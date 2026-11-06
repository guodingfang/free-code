# FreeRender 渲染性能重构方案（依赖收敛 + 单元素缓存）

## Context

`FreeRender` 是编辑器和渲染端共用的唯一递归渲染引擎，页面能不能显示对、数据能不能更新，全压在这一个组件上。它现在的问题是**失效范围**：任何一个接口状态变化，都会让整页每一条组件配置重新解析，并让每个图表重新 `setOption`。页面越大越明显，且这类问题不会报错，只会表现为「卡、闪、图表重绘」。

「页面体检」「运行自检」「AI 生成页面」都依赖它；它也是少数几个改错就会让全站数据不刷新的地方。所以这次重构按「先立不变量、再改代码、每步可回滚」的方式推进，单独立一份文档。

本文档覆盖：

- 现状机制与成本模型（为什么慢）；
- 改动必须守住的不变量（什么不能变）；
- 分阶段改动方案（每一步的代码、影响面、风险）；
- 自动化 + 手工验证清单；
- 回滚策略与明确不做的部分。

---

## 一、FreeRender 在链路里的位置

### 1.1 调用方

| 调用方                                   | 说明                                                                                                     | 是否传 `registry` |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------- | ----------------- |
| `packages/renderer/src/RendererRoot.tsx` | renderer / renderer-micro / handbook 共用入口；`elements` / `elementsMap` 来自 `useRuntimeSort` 的布局树 | 是（可注入覆盖）  |
| `packages/components/src/Page/Page.tsx`  | 页面壳组件，从 `pageStore` 取元素；**目前没有调用方**，且不传 `elementsMap`                              | 否                |

编辑器画布**不走** `FreeRender`，走 `apps/editor/src/components/EditorFreeRender/components/DropElement.tsx`（递归的 `EditorDropElement`），但它调用同一个 `resolveConfig`，所以上下文层的依赖问题对它同样成立。

### 1.2 一次渲染做的事情

`FreeRender.tsx` 的 `setup()` 里：

1. **注册表解析器**（`createRegistryResolver`）：`type → defineAsyncComponent` 包装有模块级缓存，重复调用便宜。
2. **自动加载声明**：`watchEffect` 遍历整棵树，`collectApiIds` / `collectDictTypes` 后调 `ensureLoaded`（幂等）。
3. **配置解析**：`resolvedConfigs` 一个 computed 覆盖整张 `elementsMap`，逐条调用 `resolveConfig`。
4. **递归渲染**：`renderElement` 组装 `config`、事件处理器、插槽、`key=element.id`、`onVnodeMounted/Unmounted`，再交给注册表里的组件。

`resolveConfig` 内部的顺序是硬约定（CLAUDE.md 已写明，不要动）：

```text
cloneDeep(config)
  → api / dict 注入（覆盖 props.data）
  → 表达式求值 resolveExpressions
  → PropBinding 解析 resolveBindingsDeep
  → 结构脚本 applyStructureScripts
```

### 1.3 与 runtimeSort 的关系

`RendererRoot` 传给 `FreeRender` 的 `elements` / `elementsMap` 是 `useRuntimeSort` 的 computed：

- 未开启访客排序时，`layoutElements === props.elements`、`layoutElementsMap === props.elementsMap`，引用不变；
- 开启后是重新计算的新树 / 新表。

`FreeRender` 侧只依赖 props 引用，不需要感知来源；但改动时要保证「`elementsMap` 整体换新」也能正确失效（见 P2 的缓存说明）。

---

## 二、现状问题

### 2.1 一个 computed 覆盖整张表

```ts
// packages/components/src/FreeRender/FreeRender.tsx
const resolvedConfigs = computed(() => {
  const result: Record<string, any> = {};
  Object.values(props.elementsMap).forEach((item) => {
    if (item) result[item.id] = resolveConfig(item, dataStore);
  });
  return result;
});
```

没有按元素拆分，所以**任何**一条配置或一个接口变化，都会重算全部元素。

### 2.2 依赖粒度是「全量快照」

两个地方把依赖放大到了全局：

1. `resolveConfig` 里的 `buildExpressionContext(dataStore.states)`（`packages/store/src/modules/data/expressionContext.ts`）用 `Object.entries(states)` 逐个读取每个接口的 `data / loading / error / rawData`。**建上下文的动作本身**就订阅了所有接口 —— 哪怕这条组件的表达式一个 `apis.` 都没用到。
2. `cloneDeep(mapItem.config)` 读取该条配置的全部字段，computed 因此依赖整张 `elementsMap` 的全部内容。

也就是说：computed 的依赖集合 = {所有接口的所有状态字段} × {所有元素的配置}。

### 2.3 成本模型

设 E = 组件数，A = 存在运行态的接口数。

| 事件                    | 现有开销                                                                                                            |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------- |
| 单个接口 `load()`       | 2~3 次状态变更（`loading:true` → `data` → `loading:false`），每次 **E 次** `resolveConfig`                          |
| 首屏 A 个 autoLoad 接口 | **O(A × E)** 次 `resolveConfig`                                                                                     |
| 编辑器改一个组件的属性  | 该元素自己的 computed 重算（画布已是按元素拆分），但**所有** DropElement 的 computed 因接口状态快照依赖仍会集体失效 |

单次 `resolveConfig` 的固定成本：1 次 `cloneDeep` + 3 次整棵 props 深遍历（表达式 / 绑定 / 结构脚本），结构脚本还会 `[...rows]` + `cloneDeep(base)` + 执行用户脚本。

### 2.4 下游放大：从「重算」变成「重绘」

`resolveConfig` 每轮都返回新对象，所以：

- `<Component config={...}>` 的 `config` 引用每轮都变；
- 图表组件的 `useECharts` 是 `watch(getOption, cb, { deep: true })`，getter 读 `props.config`；
- 引用变化 → watcher 触发 → 生成新 option → `setOption(option, true)`（**notMerge**）→ 整张图销毁式重绘；
- 表格类组件同理，数据被重新灌入。

即使某个图表的数据完全没变，只要它所在页面上有任意接口落地，它就会被重画一次。

### 2.5 可观察症状

- 首屏「最后一个接口回来时整页闪一下」，图表有一次明显重绘；
- 点单接口「刷新」时，页面上其它图表一起闪；
- 大页面（100+ 组件）单接口刷新的 CPU 峰值明显高于单次请求的合理成本；
- 编辑器画布里任意接口落地时，画布元素集中重算（拖拽/选中时有可感卡顿）。

---

## 三、正确性不变量（红线）

这次改动**不允许**改变以下任何一条。每条都配了验证手段，验收以「全部成立」为准。

| #   | 不变量                                                                                                                      | 为什么重要                                                 | 验证                                           |
| --- | --------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- | ---------------------------------------------- |
| I1  | **结果等价**：同一份 `elementsMap` + 同一份 store 状态下，每个元素的 `resolveConfig` 返回值与改动前深度相等（对象身份可变） | 这是重构的全部前提                                         | golden fixture 对比测试                        |
| I2  | **计算顺序不变**：api/dict 注入 → 表达式 → PropBinding → 结构脚本                                                           | 顺序反了 `props.data` 会被表达式覆盖、绑定结果会被二次求值 | 单测 + 代码评审                                |
| I3  | **api 注入覆盖语义不变**：`config.api.apiId` 存在时覆盖组件自带的 `props.data`                                              | 存量页面依赖这个行为                                       | 单测                                           |
| I4  | **表达式失败降级不变**：出错保留原值、只 warn 一次，不抛穿渲染                                                              | 用户配置语法错误是常态                                     | 既有 `tests/utils/expression.test.ts`          |
| I5  | **组件实例不重挂**：`key={element.id}` 与 vnode 结构不变，config 身份变化不会引起 unmount/remount                           | 重挂会丢表单输入、重跑挂载型接口、闪动效                   | 手工：输入框里输入后触发其它接口刷新，内容不丢 |
| I6  | **挂载/卸载通知次数不变**：`markElementMounted / markElementUnmounted` 仍由 vnode 钩子触发，次数与元素挂载一一对应          | 挂载型 autoLoad 依赖计数                                   | 单测（spy）+ 手工                              |
| I7  | **事件处理器行为不变**：`buildEventHandlers(config.events, dataStore)` 仍在渲染时构建，事件名与动作不变                     | 按钮点击、事件流程                                         | 手工：事件动作链                               |
| I8  | **包装顺序不变**：`Effects` 指令 → `renderThemeScope` 包装                                                                  | 样式集作用域与动效依赖外层包裹                             | 手工：样式集页面 + 动效                        |
| I9  | **告警不回归**：未注册组件只 warn 一次，结构脚本错误只 warn 一次                                                            | 重算次数减少不能变成告警变多或消失                         | 代码评审                                       |
| I10 | **自检链路不变**：`beginRuntimeSelfCheck` 清状态后画布重挂能重放请求，报告字段不变                                          | 页面体检依赖它                                             | 手工跑一次运行自检，对比报告                   |

补充边界（需要写进使用约定，而不是代码保证）：

- **结构脚本应当是其输入的纯函数**。缓存后脚本执行次数会减少；如果脚本里用了 `Date.now()` / `Math.random()`，输出可能与改动前不同。这类脚本本来就不适合放在渲染链里，文档中说明，不做兼容。
- 组件**不得就地修改** `props.config`（当前组件库里没有任何一处这么做，改动后要在评审中保持这条）。缓存会让被就地修改的对象在后续渲染中「粘住」，而以前会被下一次重算覆盖。

---

## 四、改动方案

### P1：表达式上下文改为「懒读」

**目标**：把依赖从「所有接口」缩小到「表达式真的读到的接口」。

只改一个函数（`packages/store/src/modules/data/expressionContext.ts`）：

```ts
export function buildExpressionContext(states: Record<string, ApiState>): Record<string, any> {
  const apis: Record<string, any> = {};
  // 一次性快照会让「建上下文」这个动作订阅所有接口：任何接口落地都作废整页配置。
  // 改成 getter：只有表达式真的读到 apis.x，才在读取它的 effect 上登记依赖。
  Object.keys(states).forEach((id) => {
    Object.defineProperty(apis, id, {
      enumerable: true,
      get() {
        const state = states[id];
        return state && { data: state.data, loading: state.loading, error: state.error, rawData: state.rawData };
      },
    });
  });
  return {
    apis,
    vars: useVariableStore().values,
    sessionStorage: sessionStorageReader,
    localStorage: localStorageReader,
  };
}
```

**为什么是安全的**：

- 依赖登记交给 Vue：getter 在 active effect 执行期间读取 `states[id]` 与 `state.data`，跟踪的就是真实读取路径，**不存在漏依赖的启发式**（这是不扫描表达式文本的原因，见「不采用的方案」）。
- `Object.keys(states)` 只跟踪 key 的增删（ITERATE_KEY）；增删接口时整体失效，正是期望行为，且很少发生。
- `enumerable` 保证 `JSON.stringify` / `{...apis}` / `Object.keys(apis)` 等现有用法行为不变。
- 同步消费：所有调用点都在同一次同步执行里读值（`resolveConfig` / `requestArgs` / dispatcher / 拦截器 / 运行自检每次重建上下文），没有跨 await 持有。
- `vars` 本来就是活对象（`useVariableStore().values`），apis 改成活视图后两者口径才一致。

**影响面（已核对全部调用点）**：

| 调用点                                       | 用法                           | 影响                             |
| -------------------------------------------- | ------------------------------ | -------------------------------- |
| `resolveConfig`                              | 表达式 / 绑定 / 结构脚本       | 收益主战场                       |
| `dataStore.dispatch`（expression 数据源）    | 同步求值                       | 无                               |
| `dataStore.buildRuleContext`（拦截器 after） | 同步                           | 无                               |
| `data/requestArgs.ts`                        | 同步                           | 无                               |
| `events/dispatcher.ts`                       | 事件动作执行时求值             | 无                               |
| `runtime-check/runRuntimeSelfCheck.ts`       | 每个动作前重建                 | 无                               |
| `editor/.../useApiBinding.ts`                | computed 内同步                | 无（依赖更精确）                 |
| `editor/.../StructureScriptField.tsx`        | 把 `apis` 存进 computed 返回值 | **需手工回归**：试运行预览仍正常 |

**P1 单独立项的价值**：它同时修好编辑器画布。`DropElement` 已经是「每元素一个 computed」，但依赖仍被这个快照拖成全局 —— 接口一落地，画布上所有元素重算。

### P2：FreeRender 改为「每条配置一个 computed」

**目标**：把「重算」从全表收敛到真正受影响的那几条。

```ts
// FreeRender.tsx setup 内
const configCache = new Map<string, ComputedRef<ConfigType>>();

const configOf = (elementId: string): ConfigType => {
  let cached = configCache.get(elementId);
  if (!cached) {
    // 一个 computed 覆盖整张表，会导致接口 X 落地时重算全页。
    // 拆成每元素一个：只有 config 自己、或它读到的 apis.x / 字典变化时才重算。
    cached = computed(() => resolveConfig(props.elementsMap[elementId], dataStore));
    configCache.set(elementId, cached);
  }
  return cached.value;
};
```

`renderElement` 里的 `resolvedConfigs.value[element.id]` 换成 `configOf(element.id)`。

**缓存生命周期**：

- 按需创建（第一次渲染到该元素时），冷启动不多建；
- 结构变化时清理已消失的 id：`watch(() => props.elements, ...)` 遍历一遍当前树，把不在树里的 id 从 Map 删掉（顺带避免无效的 dep 订阅）；
- `props.elementsMap` 整体替换时无需处理：computed 读的是 `props.elementsMap[id]`，prop 变了自动失效；
- 缓存对象挂在 `setup` 闭包里，组件卸载后整体不可达；如需更早释放，可用 `effectScope` 统一 `stop()`（非必须）。

**为什么不会漏更新**：

1. computed 只缓存结果，不改变求值过程；读取时仍在渲染 effect 里执行，依赖照常登记。
2. 缓存命中的前提是「它读过的所有响应式值都没变」——这正是「不需要更新」的充要条件。
3. 唯一的非响应式输入是 `props` 本身（`elementsMap` 引用），Vue 会因 prop 更新使 computed 失效。
4. 元素结构变化会触发渲染函数重跑，按 id 命中缓存仍是正确结果。

**重渲染边界**：插槽函数在子组件渲染时执行，因此「读到某个元素 config」的 effect 通常是它的直接父组件；某个 config 失效时，重渲染范围是这个父组件的子树，而不是整页。改动不改变这层结构，只改变失效频率。

### P3：其余两笔账（先量再改）

| 项                          | 现状                                                                                                 | 建议                                                                                                             |
| --------------------------- | ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `cloneDeep(mapItem.config)` | `resolveExpressions` / `resolveBindingsDeep` 已经产出新对象，cloneDeep 相当于把整份 props 又复制一遍 | 实测占比 > 20% 再改；改为浅拷 config + 仅对需要隔离的字段深拷。前提：确认无组件就地改 config（当前 grep 无匹配） |
| `buildEventHandlers`        | 每次渲染新建对象与闭包，导致 props 变化                                                              | config 未变时按 `config.events` 引用缓存                                                                         |
| 结构脚本                    | 每次重算都 `[...rows]` + `cloneDeep(base)` + 执行脚本                                                | P2 后只在相关元素上跑；千行级脚本再考虑「同源码 + 同 rows 引用 + 同 vars 快照 → 复用」                           |

### 不采用的方案

| 方案                                     | 否决原因                                                                                                                                                |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 扫描表达式文本里的 `apis.xxx` 建依赖表   | `apis[k]`、拼接 key、运行时变量都会漏；漏了就是「数据不更新」的静默 bug                                                                                 |
| 手写 Proxy 做依赖收集                    | 等于重造 Vue 的 tracking，且容易在嵌套对象上出错                                                                                                        |
| 把 FreeRender 拆成「每元素一个组件实例」 | 能把重渲染也压到更小粒度，但子树本来就靠插槽在子组件 render 里执行，P1+P2 后重算与重绘都已按元素收敛；收益远小于改动面（key/挂载通知/主题包装都要重验） |
| 用 `shallowRef` 整体替换渲染树强制刷新   | 只是把全量重算换成全量重挂，违反 I5                                                                                                                     |

---

## 五、风险矩阵

| 改动                        | 可能破坏                                            | 检测手段                                              | 回滚          |
| --------------------------- | --------------------------------------------------- | ----------------------------------------------------- | ------------- |
| P1 懒上下文                 | 某处依赖「上下文是快照」的假设（例如跨 await 复用） | 全调用点评审 + `StructureScriptField` 手工回归 + 单测 | 单文件 revert |
| P2 单元素缓存               | 漏依赖导致不更新；缓存未清理导致内存增长            | 等价性 fixture + 响应式单测 + 长页面手工回归          | 单文件 revert |
| P2 缓存 + 组件就地改 config | 被修改的对象在后续渲染中粘住                        | 代码评审保持「组件不得改 config」；grep 检查          | 同上          |
| 结构脚本非纯（时间/随机）   | 输出与改动前不同                                    | 文档声明；grep 现有脚本无此类用法                     | 不需要        |
| 性能优化反而变慢            | computed 数量增加带来的开销                         | P0 基线对比，未达标即回滚                             | 同上          |

---

## 六、验证计划

### 6.1 基线（P2 完成后实测）

用一次性探针在 headless Chrome 里跑真实 `RendererRoot` + 真实组件（图表走异步 registry）：200 个元素（4 张 LineChart + 196 个 Title）、8 个接口、每个接口 500 行，接口按 autoLoad 口径串行落地。两类页面形态各跑一轮：

| 场景                  | 首屏 resolveConfig         | 刷新文本类接口（24 个元素） | 刷新图表类接口（26 个元素） | 无关图表重绘 |
| --------------------- | -------------------------- | --------------------------- | --------------------------- | ------------ |
| 无结构脚本            | 400 次 / 28.8ms            | 24 次 / 0.3ms               | 26 次 / 2.1ms               | 0            |
| 每元素 500 行结构脚本 | 400 次 / 49.4ms（脚本 18） | 24 次 / 2.0ms（脚本 1.5）   | 26 次 / 5.1ms（脚本 1.8）   | 0            |

- 首屏 400 = 每个元素首绘 1 次 + 自己依赖的接口落地 1 次；P2 之前同一形态每次接口落地都全量重算，约 9 × 200 = 1800 次。
- 图表只在依赖自己的接口变化时重绘：首屏 4 次（每图 1 次），此前 8 × 4 = 32 次；刷新无关接口 0 次。
- 成本构成：`cloneDeep` 占 resolve 总耗时 9–19%；结构脚本在「所有元素共用同一段脚本」的极端形态下占 36%，绝对量 1–2ms / 次刷新。

结论：**P3 不做**。单次刷新 resolve 总耗时 < 6ms，为省下其中 1–3ms 去缓存 rows / 配置身份，收益不抵缓存失效带来的正确性风险。探针（`devPerf` 计数 + harness）已在测量后移除，需要复测时按本节口径重建即可。

### 6.2 自动化测试

新增 `tests/store/expressionContext.test.ts`：

```ts
import { describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { effect, reactive } from 'vue';
import { buildExpressionContext } from '../../packages/store/src/modules/data/expressionContext';

describe('buildExpressionContext 依赖粒度', () => {
  it('只订阅表达式真正读到的接口', () => {
    setActivePinia(createPinia());
    const states = reactive({
      a: { data: [1], loading: false, error: null, rawData: [1] },
      b: { data: [2], loading: false, error: null, rawData: [2] },
    });
    let runs = 0;
    effect(() => {
      runs += 1;
      return buildExpressionContext(states).apis.a.data;
    });
    states.b.data = [3]; // 另一个接口落地，不应触发
    expect(runs).toBe(1);
    states.a.data = [4];
    expect(runs).toBe(2);
  });
});
```

新增 `tests/components/freeRenderConfigCache.test.ts`：

1. 元素 A 的 config 只引用接口 a，元素 B 只引用 b；改 b 后 A 的 `resolveConfig` 不被调用（用 spy / 计数包装）。
2. 结构变化（删元素）后缓存被清理（暴露一个内部计数或在测试里注入）。
3. 未改变输入时重复读取返回**同一对象身份**（这是「图表不再重绘」的直接依据）。

补充：`resolveConfig` 本身的行为不应变，补两条回归用例即可（api 注入覆盖 `props.data`、表达式失败保留原值）。

### 6.3 golden fixture（等价性保障）

在改动**之前**，用当前实现跑一份页面 fixture，把每个元素解析后的 config 序列化进 `tests/fixtures/freeRender/*.json`：

- fixture 覆盖：api 数据源 + sourceField + transforms、dict 数据源、表达式（`apis.` / `vars.` / 混合文本）、PropBinding（var / api / dict 三种）、结构脚本（启用/停用/报错）、数组与嵌套对象、空配置元素；
- 每份 fixture 包含初始状态和若干次状态变更后的期望输出；
- 改完后同一测试必须全绿。这样 I1 就不靠人眼。

### 6.4 手工回归清单

**渲染端（`pnpm dev:renderer`，含编辑器预览）**

- [ ] 首屏所有接口落地后，每个组件的数据与页面发布内容一致（逐组件核对，不止看首屏渲染没报错）
- [ ] 单接口「刷新」只影响依赖它的组件；无关图表不闪
- [ ] 变量变化（事件写变量）后，引用该变量的文本 / 组件更新
- [ ] 字典加载后，绑定字典的 Select / Radio 选项出现
- [ ] 表达式引用 `apis.x.data` 的文本随接口更新
- [ ] 组件事件（按钮 → callApi / message / resetVariable）行为不变
- [ ] 挂载型 autoLoad：组件挂载时请求，卸载后计数归零（`autoLoadElementId`）
- [ ] 表单输入框里输入内容后触发其它接口刷新，输入内容不丢（I5）
- [ ] 样式集 / 主题切换后图表、组件样式正确（I8）
- [ ] 动效仍然触发（I8）

**renderer-micro（`pnpm dev:renderer-micro`）**

- [ ] 首次挂载、宿主切页、卸载后重新挂载，数据与路由基址正常
- [ ] 令牌续期（`update`）后请求头正确

**handbook**

- [ ] 组件说明与实时示例渲染正常（没有接口/字典数据时退化为静态配置）

**编辑器画布**

- [ ] 选中 / 拖拽 / 编辑属性后画布联动正确
- [ ] 任意接口落地时画布不出现「属性面板数值跳回」等异常
- [ ] 结构脚本试运行（`StructureScriptField`）上下文正确（P1 的回归点）

**页面体检**

- [ ] 运行自检重放 autoLoad 链路，报告与改动前一致（I10）
- [ ] 自检结束后画布恢复选中、变量与接口状态

### 6.5 质量门禁

```bash
pnpm --filter @free-code/store typecheck
pnpm --filter @free-code/components typecheck
pnpm --filter @free-code/renderer typecheck
pnpm typecheck:tests
pnpm test
pnpm lint
pnpm exec prettier --check <改动文件>
```

生产验证：`npx vite build` + `npx vite preview`，确认 editor 首屏没有 echarts / vxe / monaco chunk（这次改动不应影响分块，但 FreeRender 在首屏路径上，构建验证必做）。

---

## 七、实施顺序与回滚

| 阶段 | 内容                                               | 提交粒度      | 回滚方式             |
| ---- | -------------------------------------------------- | ------------- | -------------------- |
| P0   | 计数基线 + golden fixture（不改变行为）            | 1 commit      | 直接 revert          |
| P1   | 懒上下文 + 单测 + `StructureScriptField` 回归      | 1 commit      | `git revert`，单文件 |
| P2   | 单元素 computed + 缓存清理 + 单测                  | 1 commit      | `git revert`，单文件 |
| P3   | 视测量结果的 cloneDeep / 事件处理器 / 结构脚本优化 | 每项 1 commit | 逐项 revert          |

P1 与 P2 互不依赖：P1 单独上线就能让编辑器画布与渲染端同时受益；P2 只在 `FreeRender` 内生效。

实施状态（2026-11-06）：P1（`expressionContext.ts` 惰性 apis）与 P2（`FreeRender/configCache.ts`）已实现，golden fixture 已作为等价性基准入库（`tests/fixtures/freeRender/expected.json`），6.4 手工回归已通过；6.1 已按实测数据完成，结论是 P3 不做（原因见 6.1）。

---

## 八、明确不做

- 不改 `resolveConfig` 的求值语义与顺序（I2）；
- 不改 `elements` / `elementsMap` 的数据模型（结构仍以树为准、数据按 id 查表）；
- 不改 `key=element.id`、挂载钩子、插槽结构与主题包装顺序；
- 不引入虚拟滚动、不引入「浅渲染」开关；
- 不碰 `packages/request` 的 preset-interceptors；
- 不顺带修 `Page.tsx` 不传 `elementsMap` 的现状（目前无调用方，保持行为不变，另案处理）。
