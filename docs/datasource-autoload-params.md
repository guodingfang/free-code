# 接口级请求参数与自动加载挂载组件

> 面向：前端（数据引擎） / 产品设计
> **状态：已解决（2026-10-26，2026-10-27 参数上收为接口级 + 挂载组件）。** 请求参数默认只有一份：
> `ApiDefinition.requestArgs`，在页面接口弹窗的「入参」Tab 编辑 —— 自动加载、组件绑定、事件「调用接口」
> 全部共用；事件动作可以再配一组**只覆盖该次调用**的同名参数（留空即完全用接口那份）。
> 自动加载的触发点可以是页面初始化，也可以是某个组件首次挂载
> （`ApiDefinition.autoLoadElementId`），两者共用同一条串行队列。
> 关联：`packages/store/src/modules/data.ts`（数据引擎）、`packages/store/src/modules/page.ts`（页面数据）、
> `packages/components/src/FreeRender/FreeRender.tsx` 与
> `apps/editor/src/components/EditorFreeRender/index.tsx`（挂载信号）、
> `apps/editor/src/views/editor/components/LeftPanel/components/PageInterface/ApiDialog.tsx`（配置入口）、
> `apps/editor/src/views/editor/components/RightPanel/components/EventConfig/EventActionDialog.tsx`（事件调用覆盖项）。
> 出参侧「返回数据写入页面变量」的映射模型见 [api-variable-writes.md](./api-variable-writes.md)。

## 1. 原问题

给数据源打开「自动加载」后，打开页面（编辑器 / 渲染器）：请求确实发了、顺序也对，但**没有任何动态参数**。
根因不是调度丢参，而是 autoLoad 没有触发上下文 —— 事件面板里的参数只存在于
`config.events[].actions[].params`，自动加载从来没有参数来源。

随后的改进把参数挂到接口上（`autoLoadParams`），但仍然是「自动加载专用」的一份：同一个接口被事件
`callApi` 调用时还要在事件面板再配一遍，两处写法不同、值不一致时很难排查。最终收敛为下面的模型。

## 2. 参数模型：接口是唯一来源

```text
ApiDefinition
  ├─ params / body          # 静态基础值（旧 Query / Body JSON）：每次都带，相当于请求模板
  └─ requestArgs            # 接口级请求参数：发请求前求值，与静态值同名时覆盖
       ├─ args:      Record<string, any>       # 参数名 → 值（值可写 {{ vars.x }}）
       ├─ argModes:  Record<string, 'query' | 'body'>  # 显式归置（缺省按方法：GET→query，其余→body）
       └─ spreadArgs: any[]                     # 参数名留空的行 = 展开对象
```

组包顺序（`load` → `dispatch` → `assembleRequest`）：

```text
definition.params (query 基础值)
  ← requestArgs 求值后覆盖同名键
  ← 调用点显式参数（事件动作里存量的 args）再覆盖
```

- `argModes` 决定参数进 query 还是 body；`definition.params` 永远是 query，`definition.body` 只对
  POST / PUT / DELETE 生效。
- 参数名留空 = 展开对象：值求值为普通对象后，每个字段成为一个请求参数，显式参数同名优先。
- 值走通用表达式引擎（`buildExpressionContext`：vars / apis / sessionStorage / localStorage），
  不另造「只选变量」的受限语法。

**求值时机**：每次请求发出前（`load` 内），不是保存时。串行队列下，后面的接口能读到前面接口写入的
`states` / `vars`；事件调用时读到的是当次事件触发前的变量快照。

## 3. 现在的链路

```text
pageStore.setPageData
  ├─ setRequestConfig
  ├─ variableStore.syncVariables            # 快照兜底
  ├─ setAutoLoadGate(_resolveReferences())  # 引用变量 / 引用数据源解析
  └─ dataStore.syncApis
       └─ scheduleAutoLoad()                # nextTick：等本轮渲染 / 挂载 flush 结束
            └─ drainAutoLoad()              # 按页面接口顺序串行（唯一队列）
                 ├─ 基线条件：autoLoad 且 states 无键（force 时忽略）
                 ├─ 挂载条件：autoLoadElementId 非空时，该组件必须已挂载（force 时忽略）
                 ├─ waitAutoLoadGate()      # 最多 10s，失败 / 超时按快照降级
                 ├─ 复查上述条件            # gate 期间可能卸载 / 改绑 / 被事件抢先加载
                 └─ load(apiId)
                      ├─ resolveRequestArgs(definition)   # 求值 requestArgs + 展开对象
                      ├─ 与 definition.params / body、调用点参数合并
                      └─ dispatch()

组件挂载（FreeRender / EditorFreeRender 的 onVnodeMounted / onVnodeUnmounted）
  └─ dataStore.markElementMounted / markElementUnmounted
       └─ scheduleAutoLoad()                # 不直接发请求，并入上面同一条队列

事件动作 callApi / refresh（dispatcher）
  └─ dataStore.load(apiId, 动作参数?)       # 同样经过 requestArgs 合并
```

- 顺序就是页面接口面板的排序（`pageStore.reorderApi` 重建 `apis` 对象时保持插入顺序）。
  页面级与挂载型接口混在一条队列里，前序依赖（`{{ apis.x.data }}`）仍然成立。
- 已加载过的（`states[apiId]` 有键）跳过；编辑器「应用页面 JSON」用 `forceAutoLoad()` 强制重跑，
  仍走同一个 gate 与串行队列（含挂载型、即使组件未挂载）。
- 渲染器（`RendererRoot`）不调用 `setPageData`，不登记 gate，队列立即执行，变量取页面 JSON 快照。
- `_resolveReferences` 会把引用变量的模块值显式写回 `variableStore.values`
  （`syncVariables` 只补 `undefined`，不覆盖已有值），因此 gate 落定后表达式能读到最新值；
  引用数据源的 url/method 也已由模块覆盖。

## 4. 参数从哪来

| 来源 | 载体 | 何时可用 |
| --- | --- | --- |
| **接口级请求参数** | **`definition.requestArgs`（`args` / `argModes` / `spreadArgs`）** | ✅ 所有触发方式：自动加载 / 组件绑定 / 事件调用 |
| 静态基础值 | `definition.params`（query）/ `definition.body` | ✅ 始终有，不做表达式求值；与请求参数同名时被覆盖 |
| **自动加载挂载组件** | **`definition.autoLoadElementId`（elements 树中的元素 id）** | 空 = 页面初始化后入队；非空 = 等该组件挂载 |
| 事件动作覆盖项 | `config.events[].actions[].params` 的 `args / argModes / spreadArgs` | ✅ 仅事件 `callApi` 触发时；同名参数覆盖接口级请求参数 |
| 请求头 / 拦截器表达式 | `definition.headers`、L1/L2/L3 拦截器 | ✅ 发请求时现算 |

## 5. 交互设计（页面接口弹窗 →「入参」Tab）

```text
请求方式 / 接口地址            FormList
─────────────────────────────
请求参数                       ApiArgsEditor：参数名 / 值 / query·body 归置 / 变量选择器 / 展开对象
  提示：每次请求前求值，自动加载、组件绑定、事件调用共用；与静态参数同名时以这里为准
─────────────────────────────
▸ 静态参数（默认收起）         折叠面板
     Query 参数 / Body 请求体  CodeEditor（原接口弹窗里的 JSON）
```

设计取舍：

- **请求参数常驻展示**，不再和「自动加载」开关联动 —— 它的归属是接口，不是某种触发方式。
- **原 Query / Body JSON 退居「静态参数」并默认收起**：它们是请求模板 / 示例值性质，日常不编辑；
  与请求参数同名时被覆盖，语义在标题与提示里写明。
- **事件动作保留「请求参数覆盖」（仅 `callApi`）**：留空 = 完全使用接口那份；填了就只覆盖本次调用
  （同名参数优先，其余仍来自接口）。动作弹窗里的说明同时指明「接口的默认参数在页面接口弹窗的『入参』Tab」，
  避免两处各配一套却互不知情。

## 5.1 事件动作的覆盖语义（EventActionDialog）

```text
右侧「事件」面板 → 动作 = 调用接口
  ├─ 数据源             选择要调用的接口
  └─ 请求参数覆盖（可选）
       留空        → 使用接口「入参」Tab 的 requestArgs
       填了同名参数 → 只覆盖该次调用；未覆盖的键仍取接口值
```

运行时按 `load(apiId, 动作参数)` 合并：接口级 `requestArgs` 先求值展开，调用点参数最后覆盖。
因此同一个接口可以「默认一套参数 + 不同事件各自微调」，不需要在接口上重复配置。

## 5.2 弹窗布局与滚动

页面接口弹窗是「左导航 + 右内容」的工作台，滚动边界按栏位划分：

```text
Dialog（固定高度 calc(85dvh - 50px)、scrollable={false}，正文不滚）
└─ 卡片（flex 撑满正文，h 由 Dialog 的确定高度传导）
   ├─ 左导航 ElScrollbar（固定宽度、只在自己的栏位里滚）   ← 保持不动
   └─ 右面板（标题栏固定 + ElScrollbar 竖向滚动）          ← 唯一滚动区
```

- 弹窗用 `scrollable={false}`：不再套 Dialog 自带的外层滚动区，避免「滚动时整张卡片（含左导航）一起动」。
- 右侧面板的 `ElScrollbar` 靠 `flex-1 basis-0 min-h-0` 拿到确定高度，内容超高时正常出滚动条；
  切分区的 `setScrollTop(0)` 也落在这个滚动区上。
- 曾经的 bug：`@free-code/ui` 的 `Dialog` 正文滚动区用**后代选择器**写
  `.el-scrollbar__wrap { height: auto }`，连带命中内容里嵌套的滚动区（本弹窗的左导航与右面板），
  把这些 wrap 撑成内容高度，再被 `.el-scrollbar { overflow: hidden }` 裁掉 ——
  「右侧内容超出却滚不动」。现改为**直接子代**选择器（`> .el-scrollbar__wrap`），
  只作用于 Dialog 自己那条滚动区。

## 6. 挂载到组件（autoLoadElementId）

打开「自动加载」后，页面接口弹窗的「基础信息」会出现「挂载组件」树选择
（`ElTreeSelect`，按页面组件树的层级展示 `名称（类型）`，包含具名插槽里的组件，可搜索）：
默认「页面加载（默认）」，**任意层级都能选** —— 包括带子组件的父组件（容器）。

- EP 的单选树默认只让**叶子节点**可选中，点父节点只是展开 / 收起；这里传了 `checkStrictly`，
  父组件也能直接点选，展开 / 收起改由节点前的箭头负责（默认仍是全部展开）。
- 选父组件 = 等那个容器挂载时加载，与选某个子组件是同一套语义。

| 选择 | 触发时机 |
| --- | --- |
| 页面加载（默认）/ 空 | 页面数据落定后按接口顺序进入队列（存量语义，未改动） |
| 某个组件 | 该组件首次挂载后进入同一条队列；多个接口绑同一个组件时按页面接口顺序串行 |

语义与边界：

- **每个页面会话只自动请求一次**：`states[apiId]` 有键即跳过，失败也算已加载，不自动重试。
  组件卸载（切 Tab、条件渲染）后再挂载复用已有 `states`，不会二次请求。
- **挂载 ≠ 可见**：用 Vue `onMounted` 语义。Element Plus `ElTabPane` 默认 `lazy=false`，
  隐藏 Tab 的内容在页面打开时就挂载 —— 按「组件挂载即触发」执行，不做可见性判断。
  KeepAlive 失活不触发 unmount，仍按「已挂载」计。
- **挂载信号零侵入**：`FreeRender` / `EditorFreeRender` 在组件 vnode 上挂 `onVnodeMounted` /
  `onVnodeUnmounted`（Vue 保留 prop），不新增 DOM / 组件实例，不受根节点是 Fragment 影响，
  也不会透传到组件 attrs；画布编辑态与预览态同样生效。
- **悬空绑定跳过**：组件被删除后 `autoLoadElementId` 指向不存在的 id，队列跳过、**不回落**到页面级
  （静默回落会变成「页面一打开就请求」）。编辑器下拉显示 `已失效组件（<id>）` 并提示，
  页面检查报「自动加载挂载组件不存在」。
- **运行期改绑**：接口定义或组件树变化都经 `syncApis → scheduleAutoLoad`；若目标组件当时已挂载，
  下一轮队列直接加载。`upsertApi`（已加载过）仍按 `reloadWithRequestArgs` 立即重放，
  `forceAutoLoad()` 重放全部 autoLoad（含挂载型、含未挂载组件的绑定）。
- **复制组件不重映射**：绑定在接口上、指向原 elementId；复制出的新组件不会触发该接口。

## 7. 语义与边界

- `requestArgs` / `autoLoadElementId` 是**页面本地字段**：`_resolveReferences` 覆盖模块 wire 字段时显式保留
  （与 `contract` / `interceptorAfter` 同类），模块侧不配置它们。
- 存量页面把参数写在 `autoLoadParams`：运行时按 `requestArgs ?? autoLoadParams` 读取，
  编辑器打开时读出、保存时写入 `requestArgs`，旧字段自然淘汰（类型上标 `@deprecated`）。
- 表达式求值失败（语法不支持等）→ 告警后整体按「无接口级参数」发出，静态 `params` / `body` 仍生效。
- 变量不存在 → 该参数为 `undefined`（axios 丢弃 query 键，JSON 序列化丢弃 body 键），不编造默认值。
- 编辑器保存时 `autoLoad` 关闭也会保留请求参数与挂载组件，重新开启不丢；reference 数据源只读展示。
- 保存接口定义（`upsertApi`）、页面 env / 拦截器变化（`reloadLoaded`）对已加载项走
  `reloadWithRequestArgs`，请求参数照常求值。
- 切页不清空 `variableStore.values` / `dataStore.states` 是既有行为，本次未改动。

## 8. 验证记录

2026-10-26，无头 Chrome 连 editor dev server（`http://127.0.0.1:9538/editor/index`），
在页面内直接驱动 store（不改真实后端、只 stub `load`）验证通过：

| 场景 | 结果 |
| --- | --- |
| gate 等待 + 队列顺序 | gate 延迟 300ms，A / B 顺序发出，首个请求在约 340ms 后 |
| 求值 + 展开对象 + 显式覆盖 | `filters={status:'on',page:2}` 展开 + 显式 `page=3` → `{status:'on',page:3,q:'alpha'}` |
| 前序接口写变量 | A 写 `firstId=A-result` 后，B 发送时求值得到 `id=A-result` |
| 幂等 / 强制重放 | `states` 已有键时 `syncApis` 不重发；`forceAutoLoad()` 重发一次 |
| 无请求参数 | `load(apiId)` 无参 |
| 求值失败 | 告警 `意外的 token: "."` 后回退无参发出 |
| gate 超时 | 永不 settle 的 gate 在 10042ms 后降级继续，接口照常发出 |

2026-10-27，挂载组件（`autoLoadElementId`）同样用无头 Chrome + CDP 验证（stub `load`，不写真实后端）：

| 场景 | 结果 |
| --- | --- |
| 基线：页面级 + 挂载型 + 悬空定义混排 | 只发页面级（按接口顺序），挂载型 / 悬空保持未加载 |
| 组件挂载 | 只发绑定到该组件的接口，按页面接口顺序；请求参数求值随请求带出 |
| 卸载再挂载 / 加载失败后重挂 | 不重发（`states` 有键，失败也算已加载） |
| gate 期间卸载 | gate 落定后复查跳过，不请求 |
| gate 期间事件 `callApi` 抢先加载 | 队列复查 `states` 跳过，单次请求 |
| 组件已挂载 → 新增绑定 | 下一轮队列补发一次 |
| `forceAutoLoad()` | 全量重放（含未挂载组件绑定与悬空绑定），不双发，参数仍求值 |
| 真实渲染链路（`EditorFreeRender`） | 加组件触发 vnode 钩子 mount + 接口加载；删除触发 unmount；重新加入不重发 |
| 弹窗 UI（12 项） | 自动加载打开后出现「挂载组件」；空值显示「页面加载（默认）」；选项含页面组件；选中后保存 `autoLoadElementId` 落库 |
| 悬空 UI（7 项） | 删除组件后重开弹窗：下拉显示「已失效组件」+「挂载组件已删除」提示 |
| 页面体检（8 项） | 「自动加载挂载组件不存在」warning；依赖里绑定接口显示「自动加载挂载」引用且不算未使用；悬空接口的未使用提示改写 |

该轮同时修掉一个 UI 细节：`FormSchemaItem` 的 `placeholder` 必须写在 schema 顶层，
写进 `props` 会被 `FormItem` 的显式 `placeholder` 覆盖（空值时会退化成「请选择挂载组件」）。

2026-10-27，参数上收为接口级（`requestArgs`）后用无头 Chrome + CDP 验证（stub `load`，不写真实后端）：

| 场景 | 结果 |
| --- | --- |
| 自动加载 / 挂载型 / 事件 `callApi` 共用一份参数 | 三条路径请求参数一致，均按 `requestArgs` 求值 |
| 与静态 `params` 同名 | 请求参数覆盖静态值；未同名的静态值照常带出 |
| 存量 `autoLoadParams` | 运行时按 `requestArgs ?? autoLoadParams` 读取；编辑器保存后写入 `requestArgs` |
| 事件动作覆盖项 | 动作里的 `args` 只覆盖该次调用（同名优先），未覆盖的键仍取接口值 |
| 入参 Tab UI（12 项） | 「请求参数」常驻、与 autoLoad 开关无关；「静态参数」默认收起、展开可编辑；POST 显示 Query + Body，切 GET 只剩 Query，切回 POST 恢复；保存落库 `requestArgs` 且静态 `params` 不丢 |
| 事件动作弹窗 UI（9 项） | `callApi` 出现「请求参数覆盖」行并提示接口参数位置；选中数据源 → 添加一行 `status=PAID` → 保存落到 `action.params.args` |

2026-10-27，弹窗布局 / 滚动与挂载组件树（无头 Chrome + CDP，stub 数据，不写真实后端）：

| 场景 | 结果 |
| --- | --- |
| 右侧内容超高可滚到底 | 1440×900：面板 wrap 485 / 653，`scrollTop` 可到 168（到底）；1280×720 / 1024×640 同样到底（321 / 389） |
| 左侧保持不动 | 右面板滚动时左导航 `scrollTop` 恒为 0，卡片 `getBoundingClientRect().top` 不变 |
| 无外层滚动区 | 弹窗内只剩 2 个 `el-scrollbar`（左导航 + 右面板），正文不再套 Dialog 的外层滚动区；三档视口下弹窗都在视口内 |
| 修复的根因 | `Dialog` 正文滚动区的 `& .el-scrollbar__wrap { height: auto }` 命中了嵌套滚动区，改成直接子代 `& > .el-scrollbar__wrap` 后恢复 |
| 挂载组件树（12 项） | 打开「挂载组件」显示页面组件树层级（缩进 + `名称（类型）`）；树节点数与页面组件数一致；选中子节点保存写入 `autoLoadElementId`；悬空值显示「已失效组件（id）」并给出提示 |
| 父组件可选（8 项） | `Div容器` 里放一个 `按钮`：树里父 / 子两级都在；点父节点立即回显 `Div容器（Div）`、子树不折叠；保存写入父组件 id |

类型检查全部通过（`@free-code/types` / `@free-code/store` / `@free-code/components` /
`@free-code/page-inspector` / `editor` / `@free-code/renderer`），Prettier 通过。
