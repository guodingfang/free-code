# 低代码页面搭建平台 · 学习指南

> 面向第一次接手本仓库的开发同学。读完后你应该能：把项目跑起来、说清一份页面数据从保存到渲染的完整链路、
> 独立新增一个组件 / 一个事件动作 / 一个表达式上下文，并且提前避开那些会让人白屏或排查一整天的坑。
>
> 这是一份「导读」，不是 API 手册。具体细节以源码和 `CLAUDE.md` 为准；本文每条结论都能在指出的文件里对上。

---

## 0. 先跑起来

```bash
pnpm install
pnpm dev:editor      # 编辑器，http://localhost:9538
pnpm dev:renderer    # 渲染器 demo，http://localhost:9540
pnpm dev:admin       # 管理端
pnpm dev:handbook    # 组件说明手册
```

- 三个应用的 `/api` 都由各自的 `vite.config.ts` 代理到网关 `http://192.168.9.147:8080`。
- **成败看响应体 `code`，不看 HTTP 状态码**：业务失败也是 HTTP 200。信封是 `ApiResponse<T> = { code, data, message }`，
  码表与解包在 `packages/utils/src/apiEnvelope.ts`（`API_ERROR_MESSAGES` / `unwrap`）。
- 真实后端是准生产环境：探测只读、`pageSize: 1`、凭据只从环境变量取，不要打印 token / 密码，不要发 AI chat 这类写请求。

常见验证命令（ESLint 10 在本仓库不可用，别用 `pnpm lint`）：

```bash
pnpm typecheck              # 全仓 vue-tsc
pnpm --filter editor typecheck
pnpm test                   # vitest，测试在 tests/
pnpm exec prettier --check <改动文件>
```

---

## 1. 一句话心智模型

**页面是一份 JSON，编辑器负责产出它，运行时负责解释执行它。**

- **设计时（design time）**：`apps/editor` 把用户在画布上的操作写进 Pinia 的 `page` store，保存时序列化成
  `PageSchema` 落库。
- **运行时（runtime）**：`apps/renderer` 拿到同一份 `PageSchema`，交给 `RendererRoot → Page → FreeRender`
  把它渲染成真实组件，并在过程中完成表达式求值、接口请求、字典注入、事件绑定。

所以这个仓库里任何一处改动，先问自己：**我改的是「编辑器怎么写数据」，还是「运行时怎么读数据」？**
两边共用类型（`packages/types`）、共用组件（`packages/components`）、共用 store（`packages/store`），
所以改错边界的典型症状是「编辑器里好好的，预览就空了」。

页面 Schema 的核心字段（`packages/types`）：

| 字段                          | 含义                                         |
| ----------------------------- | -------------------------------------------- |
| `elements`                    | 组件树的**结构**（递归，含具名插槽 `slots`） |
| `elementsMap`                 | 每个组件**自身的数据**（扁平表，按 id 查）   |
| `apis`                        | 页面接口 / 数据源定义                        |
| `variables`                   | 页面变量                                     |
| `dicts`                       | 页面字典引用                                 |
| `config.props / config.style` | 页面级配置与样式                             |
| `styleSets / styleSetIds`     | 样式集引用                                   |

---

## 2. 仓库地图

```text
apps/
├── editor                 # 设计时主应用（三栏编辑器）
├── renderer               # 运行时 demo（极薄壳，验证渲染链路）
├── admin                  # 管理端（页面/组件/模块/模板/资产/系统）
└── handbook               # 组件说明手册（所有组件的说明 + 实时示例）

packages/
├── types                  # 所有 TS 类型（PageSchema、ApiDefinition、Action…）
├── store                  # Pinia：page / editor / data / variable / dict / component / user
├── components             # 组件库 + FreeRender + 事件分发 + Effects + 注册表
├── renderer               # RendererRoot（注入 store / 注册表 / 主题）
├── ui                     # 通用 UI（Tabs/Panel/Dialog/Form/CodeEditor/JsonViewer…）
├── utils                  # 请求客户端 / 信封 / 表达式 / 结构脚本 / 颜色 / createId
├── request                # 请求内核 + 预设拦截器（业务失败判定点，见 §11）
├── plugins                # echarts / vxe-grid 封装
├── icons                  # RenderIcon + lucide 重导出
├── ai                     # 流式对话、草稿解析、场景
├── flow                   # 事件/数据流可视化编排（vue-flow）
├── contract               # 接口契约（样本推断 / 消费点扫描 / OpenAPI 导出）
└── page-inspector         # 页面体检（静态分析 + 运行时自检）

packages/internal/vite-config   # 共享 Vite 配置（别名、分块、代理）
```

依赖方向基本是：`apps → packages`，`ui/utils/types` 最底层，`components` 依赖 `store + utils + ui`，
`renderer` 只依赖 `components + store`。**反向依赖一律视为设计错误。**

两个别名约定：

- `@/` → 各 app 自己的 `src/`；
- `@free-code/*` → workspace 包。

---

## 3. 页面数据模型：一份结构树 + 一张数据表

这是全仓库最需要先吃透的设计（`packages/store/src/modules/page.ts`）。

```text
pageStore.elements   : ComItemType[]                 // 只有结构
pageStore.elementsMap: { [id]: ComponentEntryType }  // 只有数据
```

```text
elements                          elementsMap
[{ id: 'a', type: 'Div',          {
   elements: [                       'a': { id:'a', config, name, events, api… },
     { id: 'b', slots: {             'b': { id:'b', config, name, events, api… }
         header: [{ id:'c' }] } }    'c': { … }
   ] }                            }
]
```

规则：

1. **要结构走 `elements` 树，要数据按 id 查 `elementsMap`。** 不要遍历树去取 `config`（表里已经没有子结构），
   也不要把子结构塞回表里。
2. `ComponentEntryType = Omit<ComponentType, 'elements' | 'slots'> & { elements?: never; slots?: never }`：
   用 `never` 让「往表里写子结构」「从表里递归读子结构」都变成**编译错误**。看到这个类型不要绕开它。
3. 需要「结构 + 数据」一起拿的场合（复制、插入、抽取组合组件）用 `cloneElementTree`：
   走树拿结构、按 id 查表拿数据、重新生成 id。
4. 存量数据里条目内嵌着整棵子树，`setPageData` 会调 `normalizeElementsMap` 剥离一次，首次保存即落库为扁平结构。

**撤销/重做**：`editorStore` 维护 `_historyPast / _historyFuture` 快照栈（elements + elementsMap 深拷贝），
上限 50，`jumpToHistory` / `undo` / `redo`。任何会改页面结构的 action 都先 `_captureHistory(label)`——
新加 action 时忘了这一步，用户按 Ctrl+Z 会出现「跳过了我刚做的操作」。

树操作工具：`packages/store/src/modules/editor/treeUtils.ts`
（`findNodeById` / `removeNodeFromTree` / `insertAfter` / `swapSibling` / `collectDescendantIds`），
**都递归 `slots`**；子树克隆与 ID 重映射在 `cloneUtils.ts`。

---

## 4. 组件系统（packages/components）

### 4.1 每个组件双导出

```text
packages/components/src/Functional/Empty/
├── Empty.tsx    export default defineComponent({ … })   // 运行时组件
├── Schema.ts    export default { attrs, config, events, slots }  // 编辑器配置 + 属性面板
└── index.ts     export { default as Empty } from './Empty';
                 export { default as EmptyConfig } from './Schema';
```

`Schema.ts` 的四段：

| 字段                        | 作用                                                                             |
| --------------------------- | -------------------------------------------------------------------------------- |
| `attrs: SchemaType[]`       | 右侧属性面板的表单描述（分组标题 / 输入控件 / help 文案）                        |
| `config: ConfigType`        | 拖入画布时的默认 `props / style / scopeCss / scopeStyle / events / api / source` |
| `events: EventDecl[]`       | 组件**能力声明**（有哪些事件可配），右侧「事件」tab 是否出现由它决定             |
| `slots: ComponentSlotDef[]` | 具名插槽声明（如 Card 的 header / footer），大纲树据此生成虚拟分组               |

### 4.2 注册表：`FreeRender/registry.ts`

```text
componentRegistry: { type → () => import('...') }   // 运行时组件，异步 loader
configRegistry:    { type → Schema }                // 纯数据，同步引入，可进核心 chunk
```

每个 loader 都是**静态 `import()` 字面量**，打包器才能静态分析并拆 chunk。
取用时优先用 `type → 异步 loader` 注册表（`resolveComponent` / `resolveComponentConfig` / `createRegistryResolver`）。

### 4.3 桶入口约束（首屏体积，务必遵守）

`packages/components/src/index.ts` **故意不导出** `Scene/`（vxe-table）与 `Charts/`（echarts）：

- 桶入口被 renderer 的 `RendererRoot`、editor 的 `EditorFreeRender` / `PropsConfig` / `DragElementItem` 等
  大量静态引用；一旦 `export *` 进来，vxe + echarts 会跟着首屏加载（dev 下约 12MB）。
- 同理：**不要 `import * as Components`**（静态 `import *` 无法被裁剪）。
- 也不要从 `@free-code/flow`、`@free-code/ui` 的桶入口取重依赖：flow 桶带 vue-flow + monaco；
  `CodeEditor` 走 `@free-code/ui/src/CodeEditor` 深导入 + `defineAsyncComponent`。

左侧仓库显示哪些组件由 `apps/editor/src/config/components.ts` 决定（注册表里有、这里没列，用户就看不到）。

### 4.4 组件基类

运行时组件继承 `Abstract/BaseComponent`，props 统一是 `componentRef / id / type / config / elements`；
组件用自己的 `config.style` 内联应用样式（Emotion 或原生 style 对象，**共享包与画布组件不用 Tailwind**）。

---

## 5. 渲染链路

```text
RendererRoot (packages/renderer)
  └─ Page (packages/components/Page)
       └─ FreeRender —— 遍历 elements 树，按 id 从 elementsMap 取数据
            ├─ resolveConfig(entry, dataStore)      计算最终 props
            ├─ registry 异步解析 {type} → 运行时组件
            ├─ 渲染 default slot + 具名 slots（子节点仍是 FreeRender）
            └─ onVnodeMounted → dataStore.markElementMounted(id)
```

`RendererRoot` 的 props：`elements / elementsMap / registry / apis / variables / dicts / config / module /
styleSets / styleSetIds / mode / baseTokens / applyThemeToRoot / effectsEnabled`，内部同步到
page / data / variable / dict store。渲染器自己不请求模块详情，只把调用方预取的 `module` 带进 store。

### 5.1 同步顺序有讲究

**先** module 上下文 / 请求配置 / 变量，**再**同步 `apis`。
首屏请求真正发出时，`assembleRequest` 与拦截器表达式读的就是这一步写进去的
`moduleEnvs / moduleInterceptors / requestConfig / vars`；顺序反了，首批请求会拿不到模块环境地址与 apiPrefix。

页面字典也不要在渲染器里按 type 单查 `/dicts/list`（没有 dictType 过滤，会拿到全局第一条错误字典），
统一走 `dictStore.resolveReferences`。

### 5.2 `resolveConfig` 的计算顺序（不要调换）

源码：`packages/components/src/FreeRender/resolveConfig.ts`。

```text
1. 接口 / 字典注入   config.api → dataStore.states[apiId]（sourceField 取值）
                     字典引用 → dictStore，映射成 { label, value }
                     ↳ 注入会覆盖绑定到 props.data 的值，api 绑定请避开 data 字段
2. 表达式            {{ apis.x.data.y }} / {{ variables.v }} / {{ 表单值 }}
3. PropBinding       组件声明的数据绑定（var / api / dict 三类）
4. 结构脚本          先摘出 columnsScript / gridsScript（脚本源码里可能有 {{ }}）
                     resolveExpressions → resolveBindingsDeep → applyStructureScripts（内含 transforms）
```

注意第 4 步：**脚本源码必须在表达式求值前摘出去**，否则脚本里的 `{{ }}` 会被表达式引擎当成模板求值。
表达式求值失败要吞错并保留原值——画布不能因为一条表达式整片崩。

`FreeRender` 另有两点：

- 用 `watchEffect` 对整棵树的 `collectApiIds` / `collectDictTypes` 调 `ensureLoaded`，
  所以「组件写了 `config.api.apiId`」就等于声明了依赖，组件挂载前 dataStore 会先确保加载。
- 未注册的 `type` **每个只告警一次**（`warnedTypes` Set），避免重渲染刷屏。
- 元素级样式集作用域由调用方注入 `renderThemeScope`（FreeRender 不依赖 `@free-code/ui`）。

---

## 6. 运行时引擎（packages/store + packages/components）

### 6.1 dataStore 与请求管线

`packages/store/src/modules/data.ts`：

- `states: Record<apiId, ApiState>` —— 每个接口的运行态（`data / rawData / loading / error / params`）。
- `definitions` 来自页面 `apis`；`requestConfig.env / moduleInterceptors / moduleEnvs` 由模块配置注入。
- `syncApis(apis)` → `scheduleAutoLoad()`：所有 `autoLoad` 接口进队列，`ensureLoaded(apiId)` 幂等触发 `load()`。
- 挂载型接口（`autoLoadElementId`）只在对应元素挂载时加载：`markElementMounted / markElementUnmounted`。
- 其它：`reload / reloadLoaded / reloadWithRequestArgs / forceAutoLoad / dispatch / setAutoLoadGate`。
- 自检探针：`beginRuntimeSelfCheck / endRuntimeSelfCheck / recordRuntimeSelfCheckEvent / snapshotStates / restoreStates`。

请求管线（`modules/data/requestPipeline.ts`）：

```text
assembleRequest      组装 URL / 参数 / 环境变量（{{ env.xxx }} 在此替换）
   → selectInterceptors   L1 模块拦截器 → L2 页面拦截器
   → pageApiClient       packages/utils/src/pageApiRequest.ts（baseURL 读 VITE_BASE_URL，默认 /api）
   → parseResult         按结果映射取字段
```

业务失败判定（响应体 `code`）在 `packages/request` 的 preset-interceptors —— **这块由仓库维护者自己管，不要改**。

### 6.2 表达式与上下文

`packages/utils/src/expression.ts`：`hasExpression / evaluateExpression / evaluateCondition / resolveExpressions`。
上下文由 `packages/store` 的 `buildExpressionContext(states)` 生成（apis / states / variables / dicts / 表单值等），
需要环境变量时用另一层包装补 `env`（见 `expressionContext.ts`）。

### 6.3 变量 / 字典

- `useVariableStore`：页面变量值。接口结果映射可以写变量；事件动作 `resetVariable` 调 `resetPaths(paths)`
  重置（`paths` 是完整变量路径，选到属性级时只重置该属性）。
- `useDictStore`：字典项按类型缓存，供选择类组件与表达式使用。

### 6.4 事件

- 组件有哪些事件由 Schema 的 `events` 声明；某个元素上配的动作挂在 `elementsMap[id].events` 上。
- `buildEventHandlers(events, dataStore)` 把配置转成 `{ onClick, onSearch, … }` 注入组件；
  `runActions(actions, context, onActionResult?)` 顺序执行（`packages/components/src/events/dispatcher.ts`）。

内置动作执行器只有 4 个：

| type            | 行为                                                                             |
| --------------- | -------------------------------------------------------------------------------- |
| `callApi`       | `mergeSpreadArgs(payload)` → `dataStore.load(apiId, args, argModes)`（带参请求） |
| `refresh`       | `dataStore.load(apiId)`（callApi 的无参简写）                                    |
| `message`       | `ElMessage[type](content)`；自检演练时 `context.silent` 静默                     |
| `resetVariable` | `variableStore.resetPaths(paths)`                                                |

`EventContext = { $event, apis, vars, silent? }`；`continueOnError` 控制动作链是否在异常后继续；
`ActionResultListener` 回传每条动作的 `ok / failed / skipped`（页面体检的运行自检靠它记录）。
事件也可以用可视化流程编排（`@free-code/flow`），`eventToFlow / flowToEvent` 与动作数据结构互转。

---

## 7. 编辑器（apps/editor）

入口链：`main.ts → App.tsx → layout/editor.tsx → views/editor/index.tsx`。
三栏 `Splitpanes` + 全屏模式的悬浮坞（`FullscreenDock / FullscreenPanels`）。

```text
LeftPanel（Tabs 竖排在左）
├── ElementStore    组件仓库（拖拽源）
├── PageTree        页面大纲（拖拽调层级 / 插槽）
├── PageData        页面 JSON 预览编辑
├── PageInterface   页面接口（ApiDialog）
├── PageVar         页面变量
├── PageDicts       页面字典
└── PageSetting     页面设置

Editor（画布）
├── ToolBar         缩放 / 撤销重做 / 历史 / 全屏 / 预览
├── Tool            选中、悬停指示器
└── EditorFreeRender  复用 FreeRender，叠加拖放 / 选中 / 插槽投放

RightPanel（配置面板）
├── 未选中：PageInfo + StyleConfig（页面样式）
└── 选中：  PropsConfig / StyleConfig / ApiConfig（数据）/ EventConfig（仅当组件声明了事件）
```

编辑器操作的落点都在 `editorStore`，记住几个关键 action 比记组件目录有用：

| 用户行为              | action                                                                              |
| --------------------- | ----------------------------------------------------------------------------------- |
| 点选 / 悬停定位       | `setSelectedElement` / `requestReveal`                                              |
| 拖入组件              | `addChildElements`（支持 `targetSlot`）、`addElement`、`addSubTree`                 |
| 改属性 / 样式         | `editElementInfo` / `editElementStyle` / `setElementStyleSet` / `setElementEffects` |
| 改数据绑定            | `editElementApi`                                                                    |
| 配事件动作            | `applyElementEventActions`                                                          |
| 改名（树 + 表一起写） | `renameElement`                                                                     |
| 移动 / 复制 / 删除    | `moveNode` / `moveElement` / `copyElement` / `removeElement`                        |
| AI 整页应用           | `applyPageSchema`                                                                   |
| 撤销 / 重做 / 跳转    | `undo` / `redo` / `jumpToHistory`                                                   |

页面读写（`apps/editor/src/api/modules/page.ts`）：`getPageApi` / `getPageBootstrapApi` / `savePageSchemaApi` /
`publishPageApi`。前后端形状不一致时在各 app 的 `src/api/normalize.ts` 里 `normalize*`，**不要改调用点**。

右侧面板的公共件在 `RightPanel/components/common/`：`panelUi.ts`（共用类名）、`Title`、`JsonPanel`（折叠 JSON 卡，
数据预览 / 原始数据 / 事件结构共用一套交互）。

---

## 8. AI 层（packages/ai + apps/editor/src/ai）

- 编辑器入口：`apps/editor/src/ai/assistant/`（`AiAssistantDialog` + `useAiAssistant`），上下文由
  `buildAiPageContextSchema` 构造（页面 Schema + 选中元素 + 组件目录 + `AI_SCHEMA_CONTRACT`），**≤128KB**。
- 流式契约：`POST {baseURL}/api/ai/chat/stream`，SSE 顺序 `meta → (reasoning|delta)* → ping* → done | error`；
  ping 15s；客户端空闲超时 `max(30s, heartbeat*3)`（默认 45s）；同一用户同时只能有一条流。
- 场景 `page_modify` 返回**完整 PageSchema**；带 `selectedElementId` 时前端按子树合并（`applyScopedPageSchema`）。
- `completionTokens` 封顶 12288，`finishReason: "length"` 时结果降级为 `raw` + `truncated: true`，禁止一键应用。
- 关闭弹框 / 切页面 / 卸载时主动停流。

面板内的小助手统一用 `AiInlineAssistant`：`sceneRule + buildContext + parse + formatPreview` 四个函数是插槽，
草稿的解析与校验在 `@free-code/ai/drafts`（`parseXxxDraft / formatXxxPreview / buildXxxContext`）。

**「确认草稿 → 预填新建弹框 → 用户保存」模式**（页面接口 / 变量 / 字典都走这个，可作为新增 AI 能力的范例）：

```text
onApply(draft)
  → 转成页面记录（接口：id 先 createId，保 formApi 走新增而不是改名）
  → draftVisible = true，把草稿作为 dialog 的 draft prop 传入
  → 用户点保存 → dialog emit('saved') → 父组件推进队列里的下一条
  → 用户取消   → 不 emit，父组件清空队列
```

关键点：`draft` prop **只在 `data === null`（新增）时生效**，否则会掉进编辑分支（字典编码只读、变量按名改名）。
多条目草稿（变量 / 字典）用队列串行，`saved` 必须**在关闭之前** emit，否则父组件分不清「保存」与「取消」。

---

## 9. 页面体检与接口契约

`packages/page-inspector` 的弹框有 4 个页签：概览 / 依赖与引用 / 检查 / 运行自检。

- 前三个来自静态分析 `analyzePage`：只读 `elements / elementsMap / apis / variables / dicts`，
  产出 scan / 引用 / 依赖 / 问题 / 指标；不发请求、不渲染。
- 运行自检在编辑器画布内真实跑一遍 autoLoad 链路：`beginRuntimeSelfCheck(replayApiIds)` →
  通过 `runtimeSelfCheckRevision` 重挂画布 → 等状态稳定（含 1.5s 绑定宽限）→ 事件彩排 →
  `buildRuntimeSelfCheckReport` → 恢复 states / 变量 / 选中 / preview。
- 只覆盖 autoLoad 与挂载型接口；点击类接口、写值类请求不会触发；结果是一次性快照。
- 编排层在 `apps/editor/src/runtime-check/`。

`packages/contract`：`inferSampleResponse` → `scanConsumedPoints` → `mergeContract` →
`contractCandidatesOf / buildOpenApi3`。接口契约以网关 `/v3/api-docs` 为唯一事实来源，仓库里不留快照；
审计前端调用点用 `.claude/skills/api-spec-sync`。

---

## 10. 样式与主题

### 10.1 分层：按「谁来消费这份样式」划分

| 范围                                | 用什么                                                                                      |
| ----------------------------------- | ------------------------------------------------------------------------------------------- |
| editor 自绘界面                     | Tailwind utilities + `cn()`（`apps/editor/src/utils/cn.ts`）                                |
| editor 里 Element Plus 内部节点覆盖 | 普通 CSS，集中在 `apps/editor/src/style/element-plus-skin.css`                              |
| admin 视图层                        | 与 editor 同一套 Tailwind 规范（`apps/admin/src/utils/cn.ts`）                              |
| admin 的 EP / 外壳覆盖              | `element-plus.scss` / `admin-shell.scss`（`index.scss` 顺序：sidebar → admin-shell → dark） |
| 被拖进画布的组件、共享包、renderer  | 原生 `style` 对象或 Emotion，**不引入 Tailwind**                                            |

### 10.2 颜色 token

唯一来源 `packages/ui/src/Themes/tokenCatalog.ts`（浅/深成对），themeState 计算后**内联到 `<html>`**，
EP / vxe / Tailwind / 业务组件全部取同一组 CSS 变量。

- `--background-color` = 表面；`--background-color-subtle` = 次级面；`--background-color-emphasis` = 画布。
- **不要在 CSS 里用 `!important` 改 token 值**（内联样式永远赢，写了只是第二份真值）；需要新颜色就进 catalog。
- 组件里不要写 `dark:` 变体：浅深差异全部由 token 承担。

### 10.3 Tailwind / EP 三个高频陷阱

1. Tailwind utilities 在 `@layer utilities`，EP / normalize / Emotion **未分层**，未分层无条件压过分层。
   调 EP 组件外层尺寸用 important 后缀（`mb-2!`），EP 内部节点放 skin 文件。
2. 分层内 utilities 之间**没有后写覆盖先写**：`bg-transparent` 与 `bg-primary/15` 同时挂在一个元素上，
   胜负由生成顺序决定。互斥样式拆成 `cn(base, active ? a : b)`，或用 `data-[active=true]:` 变体。
3. `normalize.css` 已在 `apps/editor/src/style/tailwind.css` 里 `@layer(base)` 引入，
   **不要再从 `main.ts` 直接 import**（未分层的 `button { font-size: 100% }` 会压掉 `text-[12px]`）。

---

## 11. 边界与「不要动」

这几处是明确的所有权边界，新人最容易误改：

| 位置                                      | 规则                                                               |
| ----------------------------------------- | ------------------------------------------------------------------ |
| `packages/request` 的 preset-interceptors | 业务失败判定点，由仓库维护者本人维护，**不要改**                   |
| 各 app `src/api/*`                        | 函数签名与后端契约对齐；形状差异在 `normalize*` 里消化，不动调用点 |
| 分页接口                                  | 不做客户端补筛（后端分页就是分页）                                 |
| `packages/components/src/index.ts`        | 不要把 `Scene` / `Charts` 加回桶入口                               |
| token                                     | 不在 CSS 里 `!important` 改值，不加第二套深色配色                  |

---

## 12. 动手：新增一个组件

以 `Functional/Empty` 为模板：

1. `packages/components/src/<分类>/<Name>/` 下建三个文件：`<Name>.tsx`（`defineComponent` + setup 返回 render）、
   `Schema.ts`（`attrs / config / events / slots`）、`index.ts`（双导出）。
2. 在 `componentRegistry` 与 `configRegistry` 各加一条（`FreeRender/registry.ts`）——loader 必须是
   `() => import('...')` 字面量。
3. 若是容器组件（有子节点），把子节点交给 `FreeRender` 递归渲染，而不是自己 map。
4. 在 `apps/editor/src/config/components.ts` 里挂到左侧仓库才可见。
5. 若组件有可配事件，在 Schema 的 `events` 里声明——右侧「事件」tab 由它决定，不在元素条目里判断。
6. 如果需要新属性面板控件，检查 `PropsConfig` 是否支持该 `attrs.type`。
7. 验证：`pnpm --filter @free-code/components typecheck`、`pnpm dev:handbook` 在手册里看效果、
   `pnpm dev:editor` 拖进画布、`npx vite build` 后确认首屏没有 echarts / vxe / monaco。

新增一个**事件动作类型**：在 `dispatcher.ts` 的 `executors` 加一条，同步 `packages/types` 的 `Action` 联合、
可视化编排的 `@free-code/flow` 转换器、以及右侧 ActionRow 的编辑表单。

新增一个**表达式上下文项**：改 `packages/store/src/modules/data/expressionContext.ts`，
并确认 `resolveConfig` 与事件上下文都能取到（两处都走 `buildExpressionContext`）。

---

## 13. 常见坑清单

| 现象                                               | 原因                                                                             | 出处                             |
| -------------------------------------------------- | -------------------------------------------------------------------------------- | -------------------------------- |
| 生产构建启动白屏 `isFunction is not a function`    | 分块组设了 `includeDependenciesRecursively: false`，chunk 循环依赖打乱初始化顺序 | `packages/internal/vite-config`  |
| editor 首屏 12MB / 出现 echarts、vxe、monaco chunk | 桶入口静态引了 Scene/Charts，或给 monaco 建了分块组                              | §4.3 / CLAUDE.md「生产构建分块」 |
| 首批请求拿不到模块环境地址                         | RendererRoot 里先同步了 `apis`，后写 `moduleEnvs`                                | §5.1                             |
| 页面字典拿到全局第一条                             | 按 type 单查 `/dicts/list`，没走 `resolveReferences`                             | §5.1                             |
| 绑到 `props.data` 的字段被接口数据冲掉             | `config.api` 注入会覆盖 `data`                                                   | §5.2                             |
| 结构脚本里 `{{ }}` 被当成表达式                    | 脚本源码没在求值前摘出                                                           | §5.2                             |
| 编辑器里改的样式预览不生效                         | `scopeCss / scopeStyle` 只做编辑与存储，**运行时渲染器不消费**                   | CLAUDE.md                        |
| 变量面板改属性后整条变量被重置                     | `resetVariable` 传了变量名而不是完整路径                                         | §6.3                             |
| EP 组件宽度/间距调不动                             | 未分层样式压过 `@layer utilities`，需要 `!` 后缀或 skin 文件                     | §10.3                            |
| 按钮里的文字莫名居中                               | `<button>` 默认 `text-align: center` 被继承到子 span                             | 写 `text-left`                   |
| 撤销跳过了一步操作                                 | 新 store action 忘了 `_captureHistory`                                           | §3                               |
| 删除树节点后节点丢了                               | `moveNode` 目标 id 不存在（先摘节点后找目标）                                    | 加存在性护栏                     |
| ESLint / lint 命令直接挂                           | ESLint 10 在本仓库不可用，用 prettier + typecheck 替代                           | §0                               |

---

## 14. 术语表

| 术语                  | 含义                                                                           |
| --------------------- | ------------------------------------------------------------------------------ |
| 组件 / type           | 一个可拖入画布的类型（`Button`、`TablePro`…），注册表的 key                    |
| 元素 / element        | 画布上一个具体实例，有唯一 id                                                  |
| 条目 / entry          | `elementsMap` 里一个元素的数据记录                                             |
| 页面接口 / 数据源     | `pageStore.apis` 里的一条 `ApiDefinition`（`api` 与 `static` 两种 sourceType） |
| autoLoad              | 页面打开自动请求的接口                                                         |
| 挂载型接口            | 带 `autoLoadElementId`，只在该元素挂载时加载                                   |
| 结果映射              | 从接口响应里取字段写进 `dataStore.states` / 页面变量                           |
| 结构脚本              | 表格/图表数据的加工脚本（`structureScript.ts`）                                |
| 转换规则 / transforms | 字段映射管道，不改原始数据                                                     |
| 样式集                | 一组可注入的样式变量，可作用于页面或单个元素                                   |
| 能力事件              | 组件 Schema 声明的事件，决定右侧「事件」tab                                    |
| 草稿 / draft          | AI 返回的结构化结果，解析校验后才允许应用                                      |
| 运行自检              | 在画布内真实跑一遍 autoLoad 链路的检查                                         |

---

## 15. 推荐阅读顺序

1. 本文 §1–§3（心智模型 + 数据模型）——先把「结构树 + 数据表」刻进脑子。
2. 读一个最简单的组件全链路：`Functional/Empty/{Empty.tsx, Schema.ts, index.ts}` → `registry.ts` → `FreeRender.tsx`。
3. `FreeRender/resolveConfig.ts` —— 运行时最核心的 80 行。
4. `packages/store/src/modules/data.ts` + `data/requestPipeline.ts` —— 接口怎么发、结果怎么进组件。
5. `apps/editor/src/views/editor/index.tsx` 与 `RightPanel/components/common/` —— 编辑器怎么组织面板。
6. 配 `docs/` 下专题文档按需查阅（见下表）。

| 想搞清楚                     | 看哪份                                      |
| ---------------------------- | ------------------------------------------- |
| 质量门禁、测试布局、注释规范 | `docs/quality-and-testing.md`               |
| AI 流式契约与场景            | `docs/AI前端对接文档.md`                    |
| 结构脚本语法                 | `docs/structure-script.md`                  |
| 表格 / 图表数据加工          | `docs/dynamic-table-chart-structure.md`     |
| 自动加载与请求参数           | `docs/datasource-autoload-params.md`        |
| 接口写变量的规则             | `docs/api-variable-writes.md`               |
| 组件注册表落库               | `docs/component-registry-db.md`             |
| 样式集与设计 token           | `docs/style-sets-and-design-tokens.md`      |
| 编辑器 UI 改造约定           | `docs/editor-ui-revamp-playbook.md`         |
| 编辑器启动与后端引导         | `docs/editor-bootstrap-backend.md`          |
| AI 后端待办与场景开通        | `docs/AI后端需求与场景开通清单.md`          |
| 组件拆分重构计划             | `docs/component-splitting-refactor-plan.md` |
| 新能源陕西样式集             | `docs/style-set-new-energy-shaanxi.md`      |
