# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 项目概述

这是一个**低代码页面搭建平台**（Low-Code Page Builder），基于 Vue 3 + TypeScript + Vite 构建。用户在可视化编辑器里拖拽组件搭页面，配置数据源 / 变量 / 字典 / 事件，页面数据落库后由渲染器在运行时解释执行——表达式、自动加载、事件动作、样式集等都由运行时引擎完成，不是静态 JSON 直出。

仓库是一个 **pnpm + turborepo 的 monorepo**：`apps/` 下 5 个应用，`packages/` 下 13 个共享包 + `packages/internal/vite-config`。

## 技术栈

| 类别        | 选型                                                                                                |
| ----------- | --------------------------------------------------------------------------------------------------- |
| 框架        | Vue 3.5（Composition API + JSX/TSX，业务代码用 `.tsx`，不用 SFC）                                   |
| 语言 / 构建 | TypeScript 5.9、Vite 8、pnpm 10 + turborepo                                                         |
| 状态 / 路由 | Pinia 4（options store）、Vue Router 5                                                              |
| UI          | Element Plus 2.14 + 自研 `@free-code/ui`                                                            |
| 样式        | Tailwind CSS v4（仅 editor / admin 的界面层）+ SCSS + Emotion（`@emotion/css`，仅共享包与画布组件） |
| 拖拽 / 分栏 | vue3-dnd + react-dnd-html5-backend、splitpanes                                                      |
| 代码编辑    | Monaco Editor（按需异步）                                                                           |
| 图表 / 表格 | ECharts 5（`@free-code/plugins`）、vxe-table 4 + vxe-pc-ui                                          |
| 流程编排    | @vue-flow/*（`@free-code/flow`）                                                                    |
| 测试        | vitest 5                                                                                            |

## 常用命令

```bash
pnpm dev             # 所有应用 (turbo run dev)
pnpm dev:editor      # 编辑器，端口 9538
pnpm dev:renderer    # 渲染器 demo，端口 9540
pnpm dev:renderer-micro # 乾坤子应用，端口 9542（父应用 entry 指向 http://<host>:9542，页面走 /<pageId>/ 路由）
pnpm dev:admin       # 管理端
pnpm dev:handbook    # 组件说明手册
pnpm build           # 构建所有应用（含 renderer-micro）
pnpm lint            # ESLint flat config，全仓 --fix
pnpm typecheck       # 各包/应用 vue-tsc --noEmit
pnpm typecheck:tests # tests/ 目录类型检查
pnpm test            # vitest run
pnpm test:watch      # vitest watch
pnpm clean           # 清理 dist 产物
```

单包验证用 `pnpm --filter <包名> typecheck`（包名即 `package.json` 的 `name`，如 `@free-code/store`、`editor`）。

## Monorepo 结构

```text
apps/
├── admin                 # PC 管理端：登录/页面与回收站/组件/模块/模板/资产(字典·样式集·数据源·变量)/系统(用户·角色·菜单·日志·设置)
├── editor                # 编辑器（设计时，核心应用）
├── renderer              # 渲染器站点（运行时跑已保存的页面）
├── renderer-micro        # 页面作为乾坤子应用（vite-plugin-qiankun；router 按路由参数 /<pageId>/ 取页面）
└── handbook              # 组件说明手册（所有组件的说明 + 实时示例）

packages/
├── components            # 组件库 + 递归渲染引擎 FreeRender + 事件分发 + Effects + 组件注册表
├── renderer              # RendererRoot（桶入口）+ runtime 子入口：发布快照/页面/模块/样式集取数 + 平台请求客户端
├── store                 # Pinia：page / editor / data / variable / dict / component / user / counter
├── types                 # 全部 TS 类型定义（含页面 Schema、ApiDefinition、RuntimeSelfCheckProbe 等）
├── ui                    # 通用 UI：Tabs / Panel / Dialog / Form / Card / Themes / CodeEditor / ContractEditor / JsonViewer / 拦截器面板
├── utils                 # 请求客户端 / 信封解包 / 表达式 / 结构脚本 / 颜色 / createId / JSON / 变量与接口表单工具
├── request               # 请求内核：axios 封装 + 预设拦截器（业务失败判定点在这里，见下）
├── plugins               # echarts / vxe-grid 封装
├── icons                 # iconify + lucide 图标封装、RenderIcon
├── ai                    # AI 能力：stream(SSE) / chat(AI 助手) / assistant(轻量助手) / drafts(场景归一)
├── flow                  # 事件流 / 数据流可视化编排（vue-flow 节点、连线、转换器）
├── contract              # 接口契约：样本推断、消费点扫描、契约合并、OpenAPI 3 导出
└── page-inspector        # 页面体检：静态分析 analyze + 运行时自检 runtime + 弹框 UI

packages/internal/
└── vite-config           # 共享 Vite 配置 (createViteConfig)
```

## 应用入口与路由

- `apps/editor/src/main.ts` → `App.tsx` → `layout/editor.tsx`（Header + RouterView）
- 编辑器主体 `views/editor/index.tsx` 内部才包 `Splitpanes` + `DndProvider`（HTML5Backend）
- 路由由 `import.meta.glob('./modules/*.ts')` 自动收集，数组展开、单对象直推（`apps/editor/src/router/modules/index.ts`）

| 编辑器路由      | 说明                               |
| --------------- | ---------------------------------- |
| `/editor`       | 编辑器布局，重定向 `/editor/index` |
| `/editor/index` | 编辑器主体（`views/editor`）       |
| `/ai`           | AI 对话页                          |
| `/ai/preview`   | AI 结果预览                        |

管理端路由在 `apps/admin/src/router/modules/admin.ts`：`/admin/dashboard`、`/admin/pages`（+ `/trash`）、`/admin/components`、`/admin/modules`（+ `/:id`）、`/admin/templates`、`/admin/assets/{dicts,stylesets,datasources,variables}`、`/admin/system/{users,roles,menus,logs,settings}`；`remaining.ts` 放 `/login`、`/403`、`/404`、`/redirect`、兜底 404。admin 的布局外壳仍是 `.vue`，视图层是 TSX。

## 编辑器架构（apps/editor/src/views/editor/）

三栏布局（splitpanes）+ 全屏模式的悬浮坞（`FullscreenDock` / `FullscreenPanels`）：

```text
├── LeftPanel（左侧栏，Tabs 左侧竖排）
│   ├── ElementStore   组件仓库（SystemElement + CustomElement，拖拽源）
│   ├── PageTree       页面大纲树（拖拽调整层级 / 插槽）
│   ├── PageData       页面 JSON 预览/编辑
│   ├── PageInterface  页面接口：接口列表 + ApiDialog（请求参数、结果映射、转换规则、模块拦截器、环境）
│   ├── PageVar        页面变量
│   ├── PageDicts      页面字典
│   └── PageSetting    页面设置（宽度、主题、样式集等）
├── Editor（画布）
│   ├── ToolBar        缩放 / 撤销重做 / 历史 / 全屏 / 预览
│   ├── Tool           选中、悬停高亮指示器
│   └── EditorFreeRender  画布渲染：叠加拖放、选中、插槽投放（SlotDropZone）
└── RightPanel（右侧配置面板）
    ├── 未选中时：PageInfo（页面信息）+ StyleConfig（页面样式）
    └── 选中组件时：PropsConfig / StyleConfig / ApiConfig（数据）/ EventConfig（仅组件声明了事件时出现）
```

- 选中：hover/click 通过 `data-id` 定位组件 → `editorStore.setSelectedElement()`
- 拖入：vue3-dnd `useDrop` → `editorStore.addChildElements()`（支持 `targetSlot`）
- 属性/样式/数据/事件编辑：RightPanel → `editorStore.editElementProps / editElementStyle / editElementApi / applyElementEventActions`
- Header：保存、发布、页面体检、AI 助手开关；页面体检与运行自检的编排在 `apps/editor/src/runtime-check/`
- 能力事件以组件 Schema 声明为准（`resolveCapabilityEvents`），不是元素条目里的快照
- 大纲树（`PageTree`）展开态外置成 `expandedKeys`（ElTree 收到新 data 会重建内部 Node、丢掉展开态），并且必须 `auto-expand-parent={false}`：该属性缺省 true，只要子节点 key 还在清单里，回填展开态就会把父节点一起展开，导致「父节点收起后立刻弹开」。工具栏的展开/收起按「可见展开态」判断（`hasVisibleExpandedNode`），不能用 keys 长度——收起父节点后子节点 key 仍留在清单里（用于保留状态）
- 顶栏 `Header/components/LayerSwitcher`：存在弹框层时出现，主页面 ⇄ 弹框/抽屉层快捷切换，语义与左栏「页面层」一致（`switchLayer` + 选中该层 + `schemaRevision++`），不用先切左栏 Tab

## 组件系统（packages/components/）

每个可渲染组件**双导出**：

- `{Component}` — 运行时渲染组件（`.tsx`，继承 `Abstract/BaseComponent`，props: `componentRef/id/type/config/elements`）
- `{Component}Config` — 编辑器默认配置 + 属性面板 Schema（`Schema.ts`）

```text
packages/components/src/
├── Abstract/       BaseComponent（组件基类）、useThemePopperClass
├── Page/           页面根组件（包裹 FreeRender）
├── FreeRender/     递归渲染引擎 + resolveConfig + structure/transform + registry
├── Container/      Page, TabPanelPage, Card, Form, Flex, Grid, Div
├── FormItems/      Input, InputNumber, Select, DatePicker, Switch, Radio, Cascader 等 15 个
├── LayoutComp/     Row, Col, Space, Divider
├── Charts/         Pie/Line/Column/Bar/TinyLine/TinyColumn/Progress/RingProgress（echarts）
├── Functional/     Tabs, Tab, Button（弹框/抽屉是页面级 overlay 层，不是组件）
├── BasicComp/      Image, Title, Text, Link, Tag
├── Composite/      组合组件
├── Scene/          SearchForm, TablePro, ChartPro, CardPro, TabPanelPage（vxe）
├── MicroApp/       IFrame, QiankunApp 乾坤子应用（qiankun，未进桶入口）
├── Effects/        vEffect 指令 + effectRegistry + 预设动效
├── events/         dispatcher：buildEventHandlers / runActions
└── index.ts        桶入口
```

**桶入口约束（首屏体积）**：`Scene`（vxe-table）、`Charts`（echarts）与 `MicroApp`（qiankun）**不进桶入口**，只用 `componentRegistry`（异步 loader）取运行时组件、`configRegistry`（纯数据 Schema）取配置。一旦 `export *` 进来，renderer 的 RendererRoot、editor 的画布 EditorFreeRender / PropsConfig / DragElementItem 等所有 `@free-code/components` 的 importer 都会在首屏把 vxe + echarts + qiankun 整包拽进来（dev 下约 12MB）。

同理：**不要 `import * as Components`**（静态 `import *` 无法被裁剪）；不要从 `@free-code/flow`、`@free-code/ui` 的桶入口取重依赖（flow 桶带 vue-flow + monaco；`CodeEditor` 走 `@free-code/ui/src/CodeEditor` 深导入 + `defineAsyncComponent`）。

**Schema.ts 结构**（`{Component}Config` 默认导出）：

```typescript
export default {
  attrs: SchemaType[],        // 右侧属性面板表单描述
  config: ConfigType,         // 默认配置 (props/style/scopeCss/scopeStyle/events/api/source)
  events: EventDecl[],        // 组件能力声明
  slots: ComponentSlotDef[],  // 具名插槽声明（如 Card 的 header/footer）
};
```

左侧仓库展示哪些组件由 `@free-code/components` 的 `componentCatalog` 决定（纯数据清单，组件手册共用），`apps/editor/src/config/components.ts` 只补图标。

## 页面数据模型

`usePageStore` 存两份数据，**职责严格分离**：

- `elements: ComItemType[]` — 组件树，**结构唯一来源**（轻量递归结构，含 `slots` 具名插槽）
- `elementsMap: { [id]: ComponentEntryType }` — 扁平 Map，**只存组件自身数据**（config/props/style/events/name/parentId），**不内嵌子结构**

要结构走 `elements` 树，要数据按 id 查 `elementsMap`。需要「结构 + 数据」一起拿的场合（复制、插入、抽取组合组件）用 `cloneElementTree`（走树拿结构、按 id 查表拿数据）作模板。

`ComponentEntryType = Omit<ComponentType, 'elements' | 'slots'> & { elements?: never; slots?: never }`：`never` 标记让「往表里写子结构」和「从表里递归读子结构」都变成编译错误。

存量页面在加载边界统一归一：`setPageData` 走 `normalizePageData`（`modules/pageNormalize.ts`），兼容旧 `children` 树 / 字符串型子节点引用、旧 `sourceType: 'dataSource'`、对象形态的 `events/variables/dicts/apis` 集合，并把条目内嵌的整棵子树剥离一次，首次保存即落库为扁平结构。渲染器快照在 `publishedPageSnapshot.ts` 做同样收敛。归一只发生在入口（`setPageData` / 发布快照 / `dict.seed` / `variable.syncVariables` / `setApis`），不要放进 `setElements` 这类热路径。

**撤销/重做**：`editorStore` 维护 `_historyPast/_historyFuture` 快照栈（elements + elementsMap + apis + overlays + 页面级资产 variables/dicts/config/events，见 `PageAssetsSnapshot`），上限 50，支持 `jumpToHistory` 与 Ctrl+Z / Ctrl+Shift+Z。

## 渲染链路

```text
RendererRoot (packages/renderer)
  └─ Page (packages/components/Page)
       └─ FreeRender —— 遍历 elements 树，按 id 从 elementsMap 取数据
            ├─ resolveConfig(entry, context)  —— 计算最终 props
            ├─ registry 异步解析 {type} 对应的运行时组件
            ├─ 渲染 default slot + 具名 slots，子节点仍是 FreeRender
            └─ onVnodeMounted → dataStore.markElementMounted(id)
```

`RendererRoot` 的 props：`elements / elementsMap / registry / apis / variables / dicts / config / module / styleSets / styleSetIds / mode / baseTokens / applyThemeToRoot / effectsEnabled`，内部同步到 page / data / variable / dict store。

同步顺序有讲究：**先** module 上下文 / 请求配置 / 变量，**再**同步 `apis`。首屏请求真正发出时，`assembleRequest` 与拦截器表达式读的就是这一步写进去的 `moduleEnvs / moduleInterceptors / requestConfig / vars`；顺序反了，首批请求会拿不到模块环境地址与 apiPrefix。页面字典走 `dictStore.resolveReferences`（`/dicts/list` 没有 dictType 过滤，按 type 单查会拿到全局第一条错误字典）。

### resolveConfig 计算顺序（不要调换）

1. **接口 / 字典注入** — `api` 引用会把接口数据写进 `data` prop（覆盖组件自带的 `data`）
2. **表达式** — `{{ apis.x.data.y }}`、`{{ variables.v }}` 等由 `resolveExpressions` 求值
3. **PropBinding** — 组件声明的数据绑定
4. **结构脚本** — `structure-script` 对表格 / 图表数据做加工（`runStructureScript`），再 `applyTransforms` 做字段映射

## 运行时引擎（packages/store + packages/components）

### dataStore（`packages/store/src/modules/data.ts`）

- `states: Record<apiId, ApiState>` — 每个接口的运行态（data / loading / error / params）
- `definitions` 来自页面 `apis`；`requestConfig.env`、`moduleInterceptors`、`moduleEnvs` 由模块配置注入
- `syncApis(apis)` → `scheduleAutoLoad()`：所有 `autoLoad` 接口进队列，`ensureLoaded(apiId)` 幂等触发 `load()`
- `markElementMounted / markElementUnmounted`：挂载型接口（`autoLoadElementId`）只在对应元素挂载时加载
- 其它：`reload / reloadLoaded / reloadWithRequestArgs / forceAutoLoad / dispatch`、`setAutoLoadGate`
- 自检探针：`beginRuntimeSelfCheck / endRuntimeSelfCheck / recordRuntimeSelfCheckEvent / snapshotStates / restoreStates`

### 请求管线（`modules/data/requestPipeline.ts`）

`assembleRequest`（组装 URL / 参数 / 环境变量）→ `selectInterceptors`（**L1 模块拦截器 → L2 页面拦截器**）→ `pageApiClient` → `parseResult`（按结果映射取字段）

- 业务失败判定（响应体 `code`）在 `packages/request` 的 preset-interceptors，**这块由用户自己维护，不要改**
- 环境解析：`resolveActiveEnv` / `setModuleEnvs`，`{{ env.xxx }}` 在组装阶段替换

### 表达式与上下文

`@free-code/utils` 的 `expression.ts`：`hasExpression / evaluateExpression / evaluateCondition / resolveExpressions`；上下文由 `buildExpressionContext` 生成（apis / states / variables / dicts / 表单值等）。表达式求值失败要吞错并保留原值，不能让画布整片崩。

### 变量 / 字典

- `useVariableStore`：页面变量值，接口结果映射可写变量，事件动作可重置变量
- `useDictStore`：字典项按类型缓存，供选择类组件与表达式使用

### 事件

- 组件事件声明在 Schema 的 `events`，动作数据挂在元素 `events` 上
- `buildEventHandlers` / `runActions`（`packages/components/src/events/dispatcher.ts`）支持 `callApi / refresh / message / resetVariable / setVariable`，`continueOnError` 控制动作链是否中断，结果可回传给监听方
- 弹框/抽屉是页面级 `overlays` 层：独立 `elements/elementsMap`，`PageLayers` 面板切层；可见变量自动创建，外层通过 `setVariable` 打开，层事件走 overlay.config.events
- 事件可用可视化流程编排（`@free-code/flow`），`eventToFlow / flowToEvent` 与动作数据结构互转

### 样式与主题

- 颜色唯一来源 `packages/ui/src/Themes/tokenCatalog.ts`，themeState 计算后内联到 `<html>`
- 组件自身 `config.style` 由组件内联应用；`scopeCss / scopeStyle` 目前只做编辑与存储，**运行时渲染器不消费**（别以为写了会生效）
- **`style` 是渲染真值、`scopeStyle` 是样式面板的表单副本**，两者必须同步：新建组件（`addElement` / `addChildElements`）与 `applyPageSchema` 都会做 `scopeStyle = { ...scopeStyle, ...style }`；面板取值走 `resolvePanelStyle()`（style + scopeStyle 合并）。只读 scopeStyle 时，AI 生成 / 接口导入的条目内边距、外边距在面板里是空的，而且面板第一次写回（`style = { ...formData, ...parseStyle(scopeCss) }`）会把 `style` 整份覆盖掉
- 样式集（style sets）通过 `styleSets / styleSetIds` 注入，主题作用域由 `renderThemeScope` 提供
- 页面级 `styleSetIds` 是三态：内部 `undefined` 跟随模块 / `[]` 不使用 / `string[]` 覆盖；**保存时 `buildPageSnapshot` 必须把跟随模块发成 `null`**——后端对 schema 字段按「缺省 = 保留旧值」处理，`JSON.stringify` 会丢掉 `undefined` 键，不发 `null` 就会出现「切回跟随模块保存后仍是旧数组」。同一条也适用于 `overlays`（一直随快照发送，无层时 `[]`）
- ECharts 主题由 `packages/plugins/src/echarts/theme.ts` 从当前作用域 token 现算，`useECharts` 按主题指纹重建实例（切亮暗 / 换样式集即时生效）；`themes/*.json` 只在没有 ThemeProvider 时兜底

## 页面体检（packages/page-inspector）

「页面体检」弹框有 4 个页签：**概览 / 依赖与引用 / 检查 / 运行自检**。

- 前三个页签来自静态分析 `analyzePage`：只读 `elements / elementsMap / apis / variables / dicts`，产出 scan / 引用 / 依赖 / 问题 / 指标；不发请求、不渲染
- **运行自检**（`runtime/`）在编辑器画布内真实跑一遍 autoLoad 链路：`beginRuntimeSelfCheck(replayApiIds)` → 通过 `runtimeSelfCheckRevision` 重挂画布 → 等状态稳定（含 1.5s 绑定宽限）→ 事件彩排 → `buildRuntimeSelfCheckReport` → 恢复 states / 变量 / 选中 / preview
- 只覆盖 autoLoad 接口与挂载型接口；点击类接口、写值类请求不会触发
- 结果是一次性快照，页面改动后需重跑

`apps/editor/src/runtime-check/` 是编排层（`errorCollector` / `runRuntimeSelfCheck` / `confirm` / `useRuntimeSelfCheck`）。

## AI 能力（packages/ai + apps/editor/src/ai）

`packages/ai` 导出 `AiChat / AiChatPanel / AiMarkdown / AiMessageItem / AiResultCard / AiInlineAssistant / useAiGenerate / configureAiRuntime` 以及 `scenes`、`drafts`、`json`、`mockRequest`、`stream`。

**编辑器里的「AI 助手」弹框只有 Agent 一种形态（对话式）**：生成页面与修改页面都走 `/api/agent/**`。旧的 free-ai 对话（`AiChat` + P1 规划 + `applyScopedPageSchema` 子树合并）已从编辑器移除，`apps/editor/src/ai/{applyScope,pageSchema,registry}.ts` 与 `useAiAssistant` / `useAiConversations` / `prompts.ts` 一并删除；`@free-code/ai` 包本身与 `/ai` 演示路由仍保留，组件手册 / PageVar 等内联助手（`AiInlineAssistant`）继续用包内能力。

- 编辑器实际在用的入口：`apps/editor/src/ai/agent/`（见下节）；`apps/editor/src/ai/diagnose/` 的体检诊断助手仍走 free-ai
- 仍适用的 free-ai 约定：`POST {baseURL}/api/ai/chat/stream`，SSE 顺序 `meta → (reasoning|delta)* → ping* → done | error`；ping 15s；空闲超时 `max(30s, heartbeat*3)`（默认 45s）；同一用户同时只能有一条流
- **输出上限**：上游模型 `completionTokens` 封顶 12288，`finishReason: "length"` 时 `result.type` 降级为 `raw`、`truncated: true`，禁止一键应用。改整个页面时预算被 reasoning 吃掉就会截断——模型侧限制，不是网络中断

### Agent 服务（`/api/agent/**`，编排层）

Agent（后端 `free-agent`）是编辑器的页面生成 / 修改引擎：「目标 → 规划 → 生成 PageSchema → 应用到画布」，落库与发布复用编辑器已有的保存 / 发布。

- **弹框只有一个形态**：`apps/editor/src/ai/assistant/AiAssistantDialog.tsx` 只渲染 `AgentPanel`（`AgentPanelLoader` 按需 `import()`，见本节末的加载陷阱），对话式布局 = 左栏会话 + 中间消息流 + 底部输入框
- 传输层在 `packages/ai/src/agent/`（`@free-code/ai/agent`，**不进桶入口**）：类型 / `normalize`（snake_case → camelCase 唯一入口）/ `labels`（工具名与错误码）/ `stream`。SSE 必须 `fetch` + `ReadableStream`（POST + Bearer，EventSource 两样都不支持），复用聊天流的 `SseBlockParser`
- 事件：`run.started → step.completed* → ping* → run.completed | run.failed`；**`ping` 每 15s 一帧用于续期空闲超时**（`stream.ts` 显式吞掉、不当业务事件），任一帧都重置计时
- **只设空闲超时（240s），不设总超时**：实测整页生成 205–261s，网关侧已把 `/api/agent/**` 超时放宽到 600s；客户端再加一个「整轮 240s」总超时会把成功的长任务掐成「连接中断」。`run.failed` 是正常终止事件（不抛错），流断开时用 `GET /runs/{id}` 对账
- **`run.completed` 与 `run.failed` 都直接下发完整 Run**（含 `steps` / `result`）：`applyEvent` 见 run 里有 steps 或 result 就直接用，只有旧版片段（`{ id, status }`）才回落 `hydrateRun`
  - 业务体在 `data.data.<run>`（平台信封套 Agent 信封），`resolveRunPayload` 最多剥三层、也兼容 Run 挂在 `run` 下 —— 少剥一层就会「有错误信息、没有步骤」
  - 失败原因取值看 **code 由哪层信封持有**：内层带非零 code 用内层 `message`（真实原因），否则用外层。搞反会把平台信封的「成功」当成失败原因
- **SSE 的 `data:` 行是平台信封 `{ code, message, data }`**：业务字段在 `data` 里，`code !== 0` 非成功。解析在 `agent/stream.ts` 的 `unwrapEnvelope`，同时兼容早期直接下发业务字段的形状
- `run.failed`：code/message 直接读信封；`data` 是完整 AgentRun（失败态仍可展示目标与已执行步骤）。runId 依次取 `data.runId` / `data.run_id` / 信封外层 `runId` / `run.id` —— 后端已显式带 runId，`run.id` 只是兜底
- **`run.result` 契约（`agent/result.ts`）**：新版把契约放在 `result.agent = { kind, summary, artifacts }` 下（旧字段 `result.schema` / `result.plan` / `result.citations` 作为兼容并列保留，会自动合并进 artifacts）；旧版直接把 `{ kind, summary, artifacts }` 或裸 schema 摊在 result 上，也支持。`kind` 是稳定枚举 `page / search / components / metrics / plan / page_draft / page_modify / noop`；`summary` 的字段按 kind 而变（`pageName / blockCount / blockNames / topLevelElementCount / validated / errorCount / warningCount / diffCount / total / returned / fallback / confidence / sectionCount / citationCount …`），`normalizeSummary` 是唯一归一入口，会话消息的 `summary` 复用它，卡片按它选渲染器；`summary` 是稳定字段（列表只返回这一半，避免 Redis 膨胀）；`artifacts` 随工具变化且**只在详情接口返回**。旧版本直接下发裸 schema / plan / citations 的形状会自动归一并进 `artifacts`，调用点只认 `AgentResult`
- **页面结构的三种形状**（`agent/result.ts` 的 `resolvePageSchema`）：标准页面（顶层 `elements` 数组）、`{ root: { elements, elementsMap } }`、**单个根节点**（`{ id, type, elements }` 没有数组）。单根节点必须先摊平成 `[root]`，否则 `normalizePageData` 会当成空页面。摊平后 `artifacts.schema` 恒为元素数组，原始形状记在 `artifacts.schemaShape`
- **应用到画布 = 整页替换**：`artifacts.schema` 经 `normalizePageData`（与页面加载同一套归一）后写进 `editorStore.applyPageSchema`，带上 `variables / dicts / config / events / overlays / styleSetIds` 且 `replaceApis: true`。变量与字典是页面的一部分（表达式 `{{ variables.x }}`、字典绑定的下拉缺了就渲染成空/原文），配置决定 env 与拦截器，所以必须一起写；`apis` 整份替换，否则旧接口会继续 autoLoad。写入顺序同 `setPageData`：配置 → 变量 → 字典 → 结构 → 数据源
- **撤销要能整组回退**：`HistorySnapshot` 已扩到 `variables / dicts / config / events`（`PageAssetsSnapshot`），否则恢复的元素树会引用到已撤销的变量
- `applyPageSchema` 仍支持只给 `elements/elementsMap/apis` 的调用（apis「缺 id 才补」、页面级资产不动），但编辑器里已经没有这种调用方
- **`summary.topLevelElementCount` 是「顶层 elements 数量」**（生成的页面只有一个 `PageContainer`，实测就是 **1**）：**绝不能拿它当组件数**，否则界面显示「1 个组件」。组件总数用 `countSchemaElements(schema)` 递归算；页面结构用 `blockCount` / `blockNames` 表达（`normalizeSummary` 也不会拿递归数去补这个字段，两种口径不能混进同一个 key）。原名 `elementCount`，后端已改名且**历史数据全量迁移**，所以不做 `?? elementCount` 回退
- **校验是三元态，不是布尔**：`page_draft` 与 `page_modify` **走同一个校验器、都下发 `artifacts.validation`**（结构 `{ validated, errors, warnings, catalogCoverage }`，errors/warnings 每项 `{ code, severity, target, message }`，展示层只取 `message`）；`validated === true/false` 才代表通过/未通过，而**校验关闭时 `validated` / `errorCount` / `warningCount` / `artifacts.validation` 会整体缺省**——缺省 ≠ 未通过，也不能把计数补成 0。展示层遇到缺省时不渲染「结构校验 / 错误警告」两行，只补一句「本次运行未开启结构校验」
- `page_modify` 的 `diff` 另有「查看改动明细」（按新增 / 修改 / 删除分组列元素名与类型）
- **应用按钮要 `status === 'succeeded'`**：失败 / 取消的运行即使残留 schema 也不给覆盖画布（`AgentResultView` 里显式判断）
- **`warnings` 的位置分 kind**：`plan` 在 `summary.warnings`（数组）；`page_draft` / `page_modify` 在 `artifacts.validation.warnings`，`summary` 里只有 `warningCount`（数字）。**两处不会同时有**，按 kind 读即可（别统一读 `summary.warnings`，否则页面草稿拿不到明细）
- **不能应用时不许静默隐藏**：结果卡片按 `run.steps` 区分——只做过 `get_page` / 检索的运行标「没有生成页面草稿」，按钮文案降级为「载入到画布」；识别不到结构时给出具体原因（不是空一块）
- **写页面只有一条路径**：生成 → 「应用到画布」→ 编辑器顶栏「保存 / 发布」。前端不调后端的 `approve` / `publish`（两个接口仍在契约里，但同一次修改会有两条写入路径，页面名与版本指针会被两边各写一次）。`run.approvalRequired` / `savedPageId` / `published` 只随 Run 记录，不驱动任何操作
- **页面上下文显式可选**：默认「独立生成」只传 `goal` + `mode: 'auto'`（不强制整页生成，查询才不被白跑）；用户选「基于当前页」才带 `pageId` + **首轮**画布快照 `pageSchema` + `mode: 'modify'`
- **`pageSchema` 只在会话首轮传**：后续轮次由后端用上一轮结果，传旧快照会把上一轮改动覆盖掉。会话一旦建立，`pageId` 由后端固定（`AgentComposer` 的上下文切换随之锁死），切到别的页面的会话也不会错用当前路由的 `pageId`（`boundPageId`）
- **`/agent/stream` 请求体已定案**：`{ goal, pageId?, conversationId?, mode, pageSchema? }` —— 与 `/runs` 完全同构，多轮与快速路径都走 stream
- **`mode` 是严格枚举**（传空串或其它值 → HTTP 422 + code 1001，不会当 auto）：只能是 `auto / create / modify`，**不传也行**。拼装时绝不能写 `mode: mode ?? ''`。当前取值：有页面上下文 → `modify`；**无上下文 → `auto`**（不是 `create`）——`create` 会**一定**走整页生成，把「指标口径是什么」这类纯查询白跑 200 秒；`auto` 让后端按动词判，生成类表述（含「我想看营收情况」）仍会走 generate_page
- **`baseVersion` 前端暂不传**：它只用于 approve 的版本冲突校验，编辑器还没记录工作副本 version，传错只会制造假冲突
- **失败文案读 `run.error`**：`agentFailureText(errorMessage, run.error)` 与 `agentAssistantReply`（`agent/reply.ts`）是唯一口径——流事件只有 code/message，打开历史失败 Run 或对账拿到 `failed` 时没有流文案，只读 `answer` 会一片空白
- **不在前端重试 plan**：上游瞬时故障由后端自动重试一次；`retryable` 只用于提示用户手动重发，不要写自动重试逻辑
- **AI 并发上限 3**（`packages/ai/src/concurrency.ts`，`AI_MAX_CONCURRENT`）：闸门挂在 `streamAiChatEvents` 与 `streamAgentRunEvents` 的最外层，所以**所有** AI 入口（Agent 运行 + 8 处 `AiInlineAssistant` + 体检诊断）共用额度，新增入口不用各写守卫。超限时**不发请求**、直接抛 `AiStreamApiError`（code 429），释放放在 `finally`，重复释放安全
  - 后端也有同一个上限（HTTP 429 + code 1200，名额与 free-ai 的 `max-streams-per-user` 共享）：闸门在进入 Agent 循环**之前**，超限不创建 Run、也不产生任何 SSE 事件，前端收到的是普通 JSON。`isAgentConcurrencyError` 认 `status === 429`，给「当前有 3 个 AI 任务在跑，请等待或取消其中一个」这句可操作文案——**不能落成「规划或生成失败」**，那会让人以为是自己描述有问题
  - 因为名额共享，3 个 Agent 同时 run 时其内部 `generate_page` 仍可能撞上 free-ai 的 1200；那种情况走 `run.failed`，文案取后端 `error`
  - 闸门必须在 token / aborted 等早退之后、`try` 之前申请：早退在 try 外，先占用会漏释放（额度越用越少）
  - Agent 面板发消息前先 `aiAvailableSlots() === 0` 预判并 toast——否则会先建出一个空会话再失败
- `page_modify` 结果带 `artifacts.diff`（`{ added, removed, modified }`），结果卡片显示 `+n / ~n / -n` 改动计数；`modify_page` 与 `generate_page` 一样算「生成动作」（判只读时不能只看 `generate_page`）
- 应用前有二次确认（`ElMessageBox`）：会整页覆盖画布、会连带写入哪些资产（变量 / 字典 / 弹框层 / 样式集）、以及「应用 ≠ 落库，要按顶栏保存」。路由上没有 `pageId` 时额外警告应用后无法保存；画布有未保存修改时（`@/composables/pageDirty` 的 `isPageDirty`，基线在 `applyEditorBootstrap` / 保存成功后刷新）在开始「基于当前页」任务时先提示一次
- **弹框内面板的按需加载不能用 `defineAsyncComponent` 的 `errorComponent`**：Vue 3 只给它 `error` 一个 prop（`retry / fail / attempts` 只传给 `onError` 回调），错误组件里声明的 `retry` 永远是空实现 → 按钮点了没反应。改为 `AgentPanelLoader`（`ai/assistant/AiAssistantDialog.tsx`）自己管状态：`loadChunkWithRetry`（`panelLoader.ts`，失败自动重试 1 次）→ 仍失败才渲染带**真实错误原文**的 `AgentLoadError`，其「重新加载」是再次 `import()`
  - JSX 里 `<component is={x} />` **不是**动态组件（babel-plugin-jsx 不做特判，会渲染成字面量 `<component>` 元素），已加载的组件必须用 `h(x)` 渲染
  - dev 下 chunk 编译失败会被 Vite 的 HMR overlay 盖住，看不到这个错误块；它真正覆盖的是「chunk 取不到」（网络抖动 / 重新部署后旧 hash）
- 弹框常驻挂载（首次打开才加载，之后只切 `modelValue`）：关闭 AI 助手不会卸载 Agent 面板，正在跑的 SSE 不会被中断
- **多轮会话**：会话是历史单位。`POST /agent/conversations`（`{title?, pageId?}`）新建，`/conversations/list` 列表，`GET /conversations/{id}` 取 `{ conversation, messages }`；发起 Run / SSE 带 `conversationId`，后端读最近 10 条消息 + 上一轮 PageSchema 作为基线。首轮才建会话（标题取 goal 前 40 字），建不出来降级成单轮运行
- 会话详情不带 Run 结果：用 `conversation.lastRunId` 再 `GET /runs/{id}` 拿最新一轮的 `result.artifacts`（否则打开历史会话时无法「应用到画布」）
- **历史轮次自带摘要**：`messages[]` 有 `run_id` / `kind` / `summary` / `run_status`，可先渲染一句结论；升级前的消息没有这些字段，回退到只显示 `content`
- **打开会话时自动补每轮结果**：只有摘要会退化成「已生成页面草稿…校验通过」一句话，结构 / 引用 / 校验明细都看不到。`collectTurnRunIds`（`agent/turnRuns.ts`）从新到旧挑最近 `AUTO_TURN_LOAD_LIMIT`（8）轮、跳过正在实时渲染的那一轮（`liveRunId`，否则同一份结果渲染两遍），`prefetchTurnRuns` 串行 `GET /runs/{id}` 填 `turnRuns`；更老的与失败的留「查看 / 重新加载这一轮结果」按钮，失败原因（如 Run 已过期）就地显示
  - 有完整结果时**不再显示摘要条**：结果卡片本身带页名 / 组件 / 区块 / 校验，两条并排等于把同一组数字说两遍
  - 串行而非并发：一次打十几个详情请求既浪费也会把会话列表接口挤掉；中途切走要提前 return，否则无主数据会写进新视图的 `turnRuns`
- **`last_run_status`**（仅会话详情返回）用于预判要不要轮询：`openRun(runId, expectedStatus)` 在详情已是终态时不再起轮询
- **引用结构**（文档 §23）：`{ chunkId, documentId, documentTitle, headingPath, version, reason, snippet }`，`snippet` 是压平截断后的命中正文——引用行靠它才有内容，只有 `chunkId` 时回退「切块 N」
- 结果卡片除计数外还给**页面结构大纲**（`buildSchemaOutline`，缩进列表 + 插槽名 + 类型，默认折叠、限 60 节点），否则「N 个组件 / 校验=true」看不出到底生成了什么；层级靠三件事表达：每层 13px 缩进 + 层间引导竖线（必须 `border-border-strong`，浅色 line 在 subtle 底上看不见）+ 顶层加粗/深层变淡，容器 `max-h-[300px]` 内滚（大页面会撑爆卡片），超过 60 行时提示剩余数量
- **`streaming` 与 `isRunning` 是两件事**：`isRunning` 只看 Run 状态（历史 Run 可能长期停在 `running`），`streaming` 才是本地 SSE 在跑。切会话 / 新建 / 发消息的守卫、输入框与取消按钮都按 `streaming` 判——按 `isRunning` 判会让「打开一个停在 running 的历史会话」把整个面板锁死（点别的会话没反应）
- **多会话并发**：`useAgentRun.ts` 只导出 `createAgentRunSession()`（单轮状态机，不碰生命周期），`useAgentRuns.ts` 按 `conversationId` 持有多个实例（key 为空串 = 建会话失败的单轮运行，挂在「新会话」视图上）。每个实例一个 `effectScope`，`drop` / `disposeAll` 时连内部 `watch` 一起回收，互不干扰
  - 面板只认「当前会话的实例」：`currentSession = runs.peek(activeConversationId)`，所以切会话天然只是换渲染目标，**不会 abort**（abort 会让后端把 Run 收尾成 `cancelled`）
  - 同一会话内仍是一轮一轮来（`currentStreaming` 挡住第二次发送）；不同会话可以同时跑，总量受 3 个全局额度约束
  - 切走时把消息存进 `messageCache[conversationId]`，回来才不会丢刚发的那句；`pendingTurns` 也按会话记，收尾时才知道要不要补气泡
  - 一轮结束时若用户正在看别的会话，`onSettled(conversationId, phase)` 里 `ElMessage.info` 提示；会话列表里每个在跑的会话各标一个呼吸点（`runningIds`）
- **轮询有上限**（`MAX_POLL_MS` = 5 分钟）：Run 可能因为流被中断长期停在 `running`，无限轮询会让面板永远「执行中」。超时 / 404 时停轮询并给「刷新状态」按钮（`refreshRun`），文案区分「本地执行 / 后台同步 / 已停止同步」（`agentRunningHint`）
- 取消只对活跃 SSE 有效（`POST /runs/{id}/cancel` + abort）；普通 `POST /runs` 无 runId 不可取消，所以 UI 只走 SSE。只有切页 / 卸载编辑器（面板 `onBeforeUnmount`）才断本地流，后台 Run 仍可从「会话」里找回（Run 保留 30 天）
- **cancel 返回 409 = 任务已结束**：真实终态可能是 `succeeded` / `failed`，`cancel()` 会静默 `refreshRun` 对账，不能把一次成功的运行显示成「已取消」
- 编辑器落点：`apps/editor/src/ai/agent/`（`AgentPanel` + `AgentConversationRail` + `AgentMessageList` + `useAgentRun` 状态机 + `useAgentConversations`），接口在 `apps/editor/src/api/modules/agent.ts`。**该模块走深导入，不进 `api/index.ts` 桶**：桶导出会把 `@free-code/ai/agent` 的 normalize 拽进首屏共享 api chunk。对接文档 `docs/Agent前端对接-完整版.md`

## 接口契约（packages/contract）

`inferSampleResponse`（样本推断）→ `scanConsumedPoints`（扫描页面里的消费点）→ `mergeContract`（合并契约）→ `contractCandidatesOf` / `buildOpenApi3`。契约编辑 UI 在 `@free-code/ui` 的 `ContractEditor`。

## Store 模块（packages/store/）

| Store               | 文件                   | 职责                                                                  |
| ------------------- | ---------------------- | --------------------------------------------------------------------- |
| `usePageStore`      | `modules/page.ts`      | 页面数据（elements 树、elementsMap、config、apis、events、styleSets） |
| `useEditorStore`    | `modules/editor.ts`    | 编辑器状态（选中、元素 CRUD、复制、撤销重做、运行自检挂载版本）       |
| `useDataStore`      | `modules/data.ts`      | 接口运行态、自动加载队列、请求管线、拦截器、环境                      |
| `useVariableStore`  | `modules/variable.ts`  | 页面变量值                                                            |
| `useDictStore`      | `modules/dict.ts`      | 字典数据                                                              |
| `useComponentStore` | `modules/component.ts` | 组件库 / 自定义组件                                                   |
| `useUserStore`      | `modules/user.ts`      | 用户、登录态（`bootstrapFromTicket` / `configureUserAuthApi`）        |
| `useCounterStore`   | `modules/counter.ts`   | 示例                                                                  |

树操作工具：`modules/editor/treeUtils.ts`（findNodeById / removeNodeFromTree / insertAfter / swapSibling / collectDescendantIds / move 相关）；子树克隆 + ID 重映射：`modules/editor/cloneUtils.ts`。

## 目录缩写 / 别名约定

- `@/` → 各 app 的 `src/`（由 `packages/internal/vite-config` 注入）
- `@free-code/*` → workspace 包
- 各 app 的 API client 放各自 `src/api/*`（非共享包）：admin / editor / renderer 各一套 `request.ts` + 领域模块
- 渲染器的页面 / 模块 / 样式集取数在 `@free-code/renderer/runtime`：独立站点与乾坤子应用共用；`@free-code/renderer` 桶入口只导出 `RendererRoot`，不要往桶里加请求客户端（handbook 只做静态渲染）
  - 渲染器（renderer / renderer-micro）页面取数只有 `GET /pages/published`：不带 env = 生产（匿名，`publicRendererRequestClient`）；`env=dev|test|pre` 需登录态（`authorizedPublicRendererRequestClient`，只注入令牌不换牌）
  - `env=dev` 返回当前工作副本（未发布也能预览），其余环境返回对应发布快照；编辑器 / 管理端预览按版本指针给出可选环境，开发环境始终可选
- 编辑器 vite.config 额外把 `@free-code/ui/src` 别名指向源码，实现 monaco 按需加载

## 关键工具模块

- `packages/utils/src/createId.ts` — `createId(type)` 生成组件唯一 ID
- `packages/utils/src/apiEnvelope.ts` — `ApiResponse` 信封、`API_ERROR_MESSAGES`、`unwrap`
- `packages/utils/src/pageApiRequest.ts` — 页面接口专用 axios 实例 `pageApiClient`（baseURL 读 `VITE_BASE_URL`，默认 `/api`）
- `packages/utils/src/platformRequest.ts` — 平台请求客户端工厂 `createPlatformRequestClient`（token 注入 / 1002 换牌 / 解包 / 错误提示），editor / admin / renderer / store 共用
- `packages/utils/src/expression.ts` — 表达式求值
- `packages/utils/src/structureScript.ts` — 结构脚本编译 / 执行 / 缓存
- `packages/utils/src/parseStyle.ts` — CSS 字符串 → CSS 对象
- `packages/utils/src/color.ts` — 颜色工具（hex/rgb 互转、明暗色）
- `apps/editor/src/utils/cn.ts`、`apps/admin/src/utils/cn.ts` — Tailwind 类名合并（过滤假值 + 空格拼接；需要冲突消解再换 tailwind-merge）
- `apps/editor/src/style/tailwind.css` — editor Tailwind v4 入口（只引 theme + utilities，**不引 preflight**；语义 token 映射到运行时 CSS 变量）
- `apps/admin/src/style/tailwind.css` — admin Tailwind v4 入口（分层模型同 editor，`@source '../'` 扫 admin 源码）
- `packages/icons/src/index.ts` — `RenderIcon` + 重导出 `lucide-vue-next`
- `packages/ui/src/Form` — `FormList` / `FormItem`：`schemaItem.hint` 会在 label 后渲染问号图标 + 悬浮提示。**字段说明优先用它，不要在控件下面堆小字**（小字会挤掉控件宽度、把弹框显得脏）
- **图片识别分两个完全不同的能力**（`docs/前端对接-图片识别.md`），不要混：
  - **A · OCR 入库**（`/api/knowledge/**`）：图片/扫描件 → 文字进知识库。上传弹框加 `ocr`（auto/force/off）与 `async` 两个 part；`ocrPending=true` 时留在弹框轮询 `tasks/detail`（3s / 上限 5 分钟），成功再刷新文档。图片走 OCR 只出文字、**丢布局**，不能当生成页面的素材 —— UI 上必须讲清，否则用户会拿 UI 截图去 OCR 再抱怨 AI 生成不对
  - **B · AI 看图**（`/api/ai/images/**` + `/api/agent/stream` 的 `imageIds`）：截图给模型看，**不进 PageSchema**，7 天过期。编辑器落点 `ai/agent/useAgentImages.ts` + `AgentImageStrip.tsx`，发送后清空
  - **二进制接口一律走 `fetchAuthenticatedBlob`**（`packages/utils/src/authenticatedBlob.ts`）：网关只认 `Authorization` 头，`<img src>` 带不上，未认证时返回的是 **HTTP 200 + JSON `{code:1002}`**，只表现为破图。所以必须 `fetch` → `blob` → `createObjectURL`，并且**按 `blob.type` 判是不是图片**（`res.ok` 是 true）；用完 `revokeBlobUrl`
  - **Agent 的错误码与 free-ai 不同**：`imageIds` 超 4 张是 **HTTP 422 + code 1001**（明细在 `data[]`，没有 `message`，`stream.ts` 的 `preflightMessage` 负责拼可读原因）；图片过期被包成 **`run.failed` + code 1200**，真实码只在 message 前缀 `1100: …`，所以按文本判断，不要用 `code === 1100`
  - 纯校验/计算模块（`uploadFile.ts`、`pageCount.ts`、`aiImageLimits.ts`）不要 import `@/api`：测试侧 `@/*` 指向 editor，会把整条 editor 依赖拖进 `typecheck:tests`
- **知识库外部文档来源**（`apps/admin/src/views/knowledge`）：Confluence 与语雀是**两个独立入口**，各自探测 `/…/status`、各自判可用（`confluenceAvailability.ts` / `yuqueAvailability.ts`）。配置项完全不同（token vs cookie），合成一个「外部文档源」开关会让一方故障连带锁死另一方
  - 语雀同步**必须自动续扫**：`truncated=true` 时拿 `nextStart` 继续，绝不能自己算 `start + limit`（跳过篇目不计入偏移，手算会错位）。`scanned` 是**单批**处理数，进度要跨批累加，`mergeYuqueBatch` 就是这个累加器（`YuqueDialog/yuqueSyncProgress.ts`，有单测）
  - `code=0` 不等于全部成功：`failed>0` 才挂错误态；`skipped`（语雀的数据表/电子表格/白板）是能力边界，**不能染成红色**；`archived>0` 才提归档，且分批续扫永远不归档（服务端条件要求 `start===0 && !truncated && failed===0`）
  - 语雀来源列只展示 `语雀 · namespace`，**不做跳转**：`sourceRef` 存的是稳定 docId，但拼原文 URL 需要 slug，后端还没落 `source_slug`
  - 纯计算模块（如同步累加器）不要 `import type … from '@/api'`：测试侧 `@/*` 指向 editor，会解析失败并把整条 editor 依赖拖进 `typecheck:tests`
- `packages/ui/src/General/Pagination.tsx` — 列表分页统一用它（内部 `v-model:current-page` / `v-model:page-size`）。**不要在 JSX 里手写 `<ElPagination currentPage>` 再配 `onCurrent-change`**：EP 2.14 的 `assertValidUsage` 只认 `onUpdate:currentPage` / `onUpdate:current-page` / `onCurrentChange`（`pageSize` 同理），名字对不上就 `return null` —— 整块渲染成 `<!---->`、只在 console 留一条 debugWarn，表现是「列表只有第一页、也没有翻页条」

## 生产构建分块

`packages/internal/vite-config` 的 `codeSplitting` 只给 **vue 家族 / element-plus / dnd** 建组，三组都保持默认的 `includeDependenciesRecursively: true`：

- **不要设 `includeDependenciesRecursively: false`**：组内模块的依赖会被甩到别的 chunk，反过来形成 chunk 之间的循环 import。生产包里模块初始化顺序被打乱，`BaseComponent` 顶层调用 `defineComponent` 时 `isFunction` 还没赋值 → 启动即白屏 `TypeError: isFunction is not a function`（dev 下看不出来）。
- **不要给 monaco 建组**：递归会把 vite 的 `\0vite/preload-helper.js` 吞进 monaco 组，而入口静态 import 这个 helper → monaco 被迫首屏加载。`CodeEditor` 走 `defineAsyncComponent` + `v-if` 门控，交给自动分块即可。

验证生产包：`npx vite build` → `npx vite preview` → 打开页面确认 `#app` 有内容且无异常；editor 首屏不应出现 `echarts` / `TablePro` / monaco chunk。

### 首屏与桶入口

- **桶入口会二次拉入异步组件**：`@free-code/components` 的桶导出全部运行时组件，`FreeRender` 的调用方（renderer / 编辑器画布 / 工具链）必须用 `@free-code/components/core`；不要为 `configRegistry` / `componentCatalog` / `resolveConfig` 从桶入口取。
- `@free-code/ui` 的桶入口包含 `ContractEditor` / `Interceptor` / `StructureScript`；入口链路（`main.ts`、`App`、AI 运行时）不要从桶取，改用 `@free-code/ui/src/General`、`@free-code/ui/src/Themes/*`、`@free-code/ui/src/Dialog` 等深导入。
- `@free-code/components` / `@free-code/ui` / `@free-code/ai` 已声明 `sideEffects`；新增依赖 CSS 的模块要把 `**/*.css` 留在白名单里，否则会随树摇被删。
- 首屏预算：`pnpm analyze:first-load editor --route editor- --budget-js 1000 --budget-css 330`（renderer 用 `--route demo- --budget-js 600 --budget-css 80`）。首屏闭包中不允许出现 `monaco`、`echarts`、`vxe`、`TablePro`、`shiki`、`mermaid`。
- **renderer 不建 element 分块组**：renderer 用到哪些 EP 组件要到运行期才知道，element 组会把懒加载组件用到的 EP 也塞进首屏共享 chunk（实测 875KB → 458KB）；editor 反之，保留 element 组能复用同一份 EP（去掉后 970KB → 1522KB）。
- dev 的 `optimizeDeps` 只放首屏高频依赖；monaco、AI 渲染栈（`shiki` / `mermaid` / `x-markdown-vue`）走 `exclude`，避免冷启动预构建几百个文件。

## 后端接口

三个 app 的 `/api` 由各自 `vite.config.ts` 代理到真实网关 `http://192.168.9.147:8080`（Spring Cloud 网关）。

- **成败看响应体 `code`，不看 HTTP 状态码**：业务失败也返回 HTTP 200。信封 `ApiResponse<T> = { code, data, message }`，码表与解信封工具在 `packages/utils/src/apiEnvelope.ts`（`API_ERROR_MESSAGES` / `unwrap`）。
- 接口契约以网关的 `/v3/api-docs` 为唯一事实来源，仓库里不留快照；用 `.claude/skills/api-spec-sync` 审计前端调用点与规格是否对得上。
- 各 app 的 API client 放各自 `src/api/*`，函数签名与后端契约对齐。前后端形状不一致时在 api 边界 `normalize*`，不要改调用点。
- 真实后端是准生产环境：探测只读、`pageSize: 1`、走 8080、凭据只从环境变量取，不要打印 token / 密码，也不要发 AI chat 这类写请求。

## 代码风格

- 组件用 **JSX/TSX**：`defineComponent` + `setup()` 返回 render 函数
- Prettier：120 字符宽、单引号、2 空格缩进、trailing commas
- ESLint：flat config（`eslint.config.mjs`），vue3-recommended + TS recommended + Prettier，允许 `any` 和非空断言
- Commitlint：conventional commits（`feat:` / `fix:` / 等）
- 标识符写完整名字，不用 `a / s / L / p` 这类单字母简写
- **注释默认不写**。只允许三类，每条不超过 2 行：
  - **不变量 / 顺序**：写错会出故障（例：`RendererRoot` 必须先同步 module/变量再同步 apis）
  - **平台 / 框架陷阱**：现象 + 原因 + 规避（例：给 monaco 建分块组会导致首屏加载）
  - **后端怪癖**：接口形状与直觉不符的地方
- **禁止**：复述代码（`// 设置选中`）、逐字段注释、`// =====` 装饰横幅、历史叙述（「原来…后来…」）、注释掉的旧代码、复述类型签名的大段 JSDoc。公共 API 最多一行 JSDoc，说明「为什么存在 / 何时用」。详见 `docs/quality-and-testing.md` §5

### 样式分层（按「谁来消费这份样式」划分，不要混用）

- **editor 全部自绘界面** → Tailwind utilities（`apps/editor/src/style/tailwind.css`，条件拼接用 `cn()`）；`apps/editor/src` 下不使用 Emotion
- **editor 里 Element Plus 内部节点覆盖** → 普通 CSS 类，集中在 `apps/editor/src/style/element-plus-skin.css`（不进入任何 `@layer`，类名从 `views/editor/styles/editorUi.ts` 导出）
- **admin 的视图层（`apps/admin/src/views`）** → 与 editor 同一套 Tailwind 规范（`apps/admin/src/style/tailwind.css`，`cn()` 在 `apps/admin/src/utils/cn.ts`）；`views` 下不使用 Emotion
- **admin 的 Element Plus / 外壳覆盖** → 组件级细节 `apps/admin/src/style/element-plus.scss`；外壳与 EP 全局密度/皮肤 `apps/admin/src/style/admin-shell.scss`。后者由 `index.scss` 按 `sidebar → admin-shell → dark` 顺序 `@use`，必须晚于 `sidebar.scss`、早于 `dark.scss`，**不要把外壳规则挪进 `element-plus.scss`**。`reset.scss` 整份在 `@layer base` 内，且 `tailwind.css` 必须是 `main.ts` 的第一个样式导入
- **详情弹框里的分页列表**（`DocumentDetailDialog` 的切块 / 待建指标 / 版本）：分页条是**固定页脚**，不能跟着列表滚。做法是给 `DetailDialog` 传 `tableBody`（正文变成不滚动的 flex 列）+ 面板内部滚动区 `panelScrollClass` + 页脚 `pagerBarClass`；面板根要 `flex h-full min-h-0 flex-col`，否则 `h-full` 在滚动父级里会塌。翻页后用 `usePagedScroll` 复位面板内部滚动——父级 `scrollToTop` 够不到内层滚动区
- **真正由运行时数据决定的尺寸/位置** → 原生 `style` 对象（如画布宽度 `pageWidth`），不为此引入 Emotion
- **被拖进画布的组件（`packages/components` 等渲染链）** → 保持原样，只用原生 `style` 对象或 Emotion，**不引入 Tailwind**
- **共享包（ui / renderer / ai / flow / page-inspector 等）与 renderer app** → 只用原生 `style` 对象或 Emotion，**不引入 Tailwind**
- 旧的 `cs` 原子样式对象（原 `packages/utils/src/style/`）已删除，不要恢复

### 颜色 token

- 唯一来源 `packages/ui/src/Themes/tokenCatalog.ts`（浅 / 深成对，zinc 灰阶），themeState 计算后内联到 `<html>`；EP / vxe / Tailwind / 业务组件全部取同一组变量
- 语义：`--background-color` = 表面（卡片/面板/外壳）、`--background-color-subtle` = 次级面（栏位/表头/条纹）、`--background-color-emphasis` = 画布；深色下由暗到亮依次是 画布 → 表面 → 次级面 → hover → active
- **不要在 CSS 里用 `!important` 改 token 值**（内联样式永远赢，写了就是第二份真值）；需要新颜色就进 catalog
- 外壳 / 页签 / 菜单不写第二套深色配色；`dark.scss` 只留 EP dark css-vars 的引入与个别投影差异
- admin 侧栏只保留 `data-theme="light"` 一套 token 皮肤；主色只由 catalog 决定
- editor 的本地 token 覆盖只持久化与默认值不同的键（`free-code:theme-tokens-v2`）
- 组件里不要写 `dark:` 变体：浅深差异全部由 token 承担

### Tailwind / EP 陷阱

- ⚠️ Tailwind utilities 位于 `@layer utilities`，而 EP / normalize / Emotion 的 CSS 未分层，**未分层规则无条件压过分层 utilities**。给 EP 组件调外层尺寸/间距时用 important 后缀（如 `mb-2!`、`w-19.5!`），或换掉带默认值的 EP 外壳元素；EP 内部节点（`.el-input__wrapper` 等）不要硬写任意变体，放进各自的 skin 文件
- ⚠️ 分层内的 utility 之间**没有「后写覆盖先写」**：同一属性（如 `bg-transparent` 与 `bg-primary/15`）同时挂在一个元素上时，胜负由 Tailwind 生成顺序决定。条件互斥的样式要么拆成 `cn(base, active ? activeClass : idleClass)`，要么把选中态写成 `data-[active=true]:` 变体（属性选择器权重更高）
- ⚠️ `normalize.css` 已在 `apps/editor/src/style/tailwind.css` 里以 `@import 'normalize.css' layer(base)` 引入（**不要再从 main.ts 直接 import**）：未分层的 `button { font-size: 100% }` 会压掉按钮上的 `text-[12px]`
- ⚠️ 覆盖 EP 时若选择器权重与 EP 打平（如 `.el-tabs--left .el-tabs__item.is-left`），靠加载顺序分胜负，需加一层选择器（`> .el-tabs__header`）稳定压住

## 质量门禁

- 静态：`pnpm typecheck` + `pnpm typecheck:tests`；改动包的 `pnpm --filter <pkg> typecheck`
- 单测：`pnpm test`（vitest，`tests/` 目录）
- 静态检查：`pnpm lint`（ESLint 10 flat config，全仓 0 error）；格式 `pnpm exec prettier --check <改动文件>`
- 生产验证：editor / renderer / renderer-micro 走 `npx vite build` + `npx vite preview`，确认首屏没有 echarts / vxe / monaco
- 已知历史问题见 `docs/quality-and-testing.md` §7（旧 `.vue` 页面、无渲染/拖拽测试等）

## 文档索引（docs/）

| 文件                                       | 内容                                                                                                                                                                                                                  |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `项目全景梳理.md`                          | 当前代码全景：规模、依赖方向、应用/包职责、端到端链路、风险清单（先读这份）                                                                                                                                           |
| `learning-guide.md`                        | 新人导读：心智模型、数据模型、渲染链路、常见坑                                                                                                                                                                        |
| `quality-and-testing.md`                   | 质量门禁、测试布局、注释与死代码规范、pre-commit 清单                                                                                                                                                                 |
| `对接与设计参考.md`                        | 22 篇旧文档的合并版：AI 流式 / 知识库 / 任务中心 / 权限与审计 / 多环境部署 / 启动聚合等后端契约，样式集、乾坤子应用、FreeRender 性能、结构脚本、自动加载、出参写变量等设计专题                                        |
| `Agent前端对接-完整版.md`                  | **当前权威版本**（含 2026-11-17 更新）：`topLevelElementCount` 改名、两种 kind 都有 `validation`、`mode` 严格枚举、空闲/总超时区分、429 并发上限 3、引用与 warnings、联调自测清单、实测耗时                           |
| `后端待确认清单.md`                        | **16 项已全部答复**（2026-11-19），现为结论索引：问题 → 结论 → 前端落点；含两个部署态跟进项（重启 gateway、Nacos 双实例）                                                                                             |
| `后端确认答复-语雀与Agent待确认清单.md`    | 后端对 16 项的逐条答复（标注 `[代码]/[实测]/[配置]`），含「与清单结论不同的 5 条」与 Nacos 双实例的排查说明                                                                                                           |
| `后端配合清单-页面弹框层与页面级样式集.md` | 弹框/抽屉层 `overlays` 与页面级 `styleSetIds` 的 schema 契约与验收基线；后端已闭环（2026-11-18），含「缺省 = 保留旧值」下前端必须发 `null` 的约定、8 点白名单回归清单                                                 |
| `前端待办-知识库三页改造.md`               | 知识库三页（文档 / 组件 / 页面索引）的改造待办与验收点                                                                                                                                                                |
| `前端对接-图片识别.md`                     | 图片识别两块能力：OCR 入库（`ocr`/`async` 两个 part、异步任务轮询、原页预览、页码溯源）与 AI 看图（`images/upload` + 三接口 `imageIds`，§3.8 专讲 Agent）；11 条已知坑（二进制接口、SSE Accept 头、pageCount 缺省等） |
| `后端配合清单-会话图片.md`                 | Agent 会话消息缺图片字段：需在 `messages[]` 回 `images[]`（imageId / filename / expiresAt 等），否则刷新后图片丢失；另含「多轮是否沿用图片上下文」的产品定夺项                                                        |
| `前端对接-知识库语雀导入.md`               | 语雀作为外部文档来源的契约：`/yuque/status`、`/yuque/import`、`/yuque/sync`，`skipped`/`detailsTruncated` 与 Confluence 的差异、1205/1206 错误码、分批续扫的归档陷阱、联调清单                                        |
| `生成质量-实施清单.md`                     | `/admin/ai-quality` 改造的**当前权威 spec**（4 页签 / 采用率埋点 / 跑评测任务 / 建议队列 / 规则试跑 / 变体 A/B）；含空值规则、恒定结构、`scene=page_` 陷阱                                                            |
| `生成质量-后端答复与运维.md`               | 后端对确认清单的逐条答复 + 部署运维记录：`X-Trace-Id` 打通采用率、`ai:eval:run` 权限 SQL、runner 计划任务、`estimate` 不支持 `mode=ab` 等实测结论                                                                     |
| `新能源陕西子应用低代码复刻计划.md`        | 新能源陕西子应用扫描结论、能力差距、组件/动作扩展、分波次迁移与验收计划                                                                                                                                               |
