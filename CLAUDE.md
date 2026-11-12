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
├── Functional/     Tabs, Tab, Button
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

**撤销/重做**：`editorStore` 维护 `_historyPast/_historyFuture` 快照栈（elements + elementsMap 深拷贝），上限 50，支持 `jumpToHistory` 与 Ctrl+Z / Ctrl+Shift+Z。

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
- `buildEventHandlers` / `runActions`（`packages/components/src/events/dispatcher.ts`）支持 `callApi / refresh / message / resetVariable`，`continueOnError` 控制动作链是否中断，结果可回传给监听方
- 事件可用可视化流程编排（`@free-code/flow`），`eventToFlow / flowToEvent` 与动作数据结构互转

### 样式与主题

- 颜色唯一来源 `packages/ui/src/Themes/tokenCatalog.ts`，themeState 计算后内联到 `<html>`
- 组件自身 `config.style` 由组件内联应用；`scopeCss / scopeStyle` 目前只做编辑与存储，**运行时渲染器不消费**（别以为写了会生效）
- 样式集（style sets）通过 `styleSets / styleSetIds` 注入，主题作用域由 `renderThemeScope` 提供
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

- 编辑器 AI 助手入口：`apps/editor/src/ai/assistant/`（`AiAssistantDialog` + `useAiAssistant`），上下文由 `buildAiPageContextSchema` 构造（页面 Schema + 选中元素 + 组件目录 + `AI_SCHEMA_CONTRACT`）
- 页面上下文 **≤128KB**，超限后端的 `1001` 会拒绝
- 场景 `page_modify` 返回**完整 PageSchema**；带 `selectedElementId` 时前端按子树合并（`applyScopedPageSchema`），可以只回增量
- 流式契约：`POST {baseURL}/api/ai/chat/stream`，SSE 顺序 `meta → (reasoning|delta)* → ping* → done | error`；ping 15s；客户端空闲超时 `max(30s, heartbeat*3)`（默认 45s）；同一用户同时只能有一条流
- **输出上限**：当前上游模型 `completionTokens` 封顶 12288，`finishReason: "length"` 时 `result.type` 降级为 `raw`、`truncated: true`，前端禁止一键应用。改整个页面时如果预算被 reasoning 吃掉就会截断——这是模型侧限制，不是网络中断
- 编辑器关闭弹框 / 切页面 / 卸载时会主动停流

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

| 文件                                         | 内容                                                                                                                  |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `项目全景梳理.md`                            | 当前代码全景：规模、依赖方向、应用/包职责、端到端链路、风险清单（先读这份）                                           |
| `learning-guide.md`                          | 新人导读：心智模型、数据模型、渲染链路、常见坑                                                                        |
| `quality-and-testing.md`                     | 质量门禁、测试布局、注释与死代码规范、pre-commit 清单                                                                 |
| `AI前端对接文档.md`                          | AI 流式接口契约、场景、上下文、错误码                                                                                 |
| `AI后端需求与场景开通清单.md`                | 后端待办与场景开通                                                                                                    |
| `前端对接-知识文档上传与Confluence.md`       | 知识库文档上传 / Confluence 导入契约                                                                                  |
| `知识文档上传与Confluence-后端待确认清单.md` | 知识库后端待确认项                                                                                                    |
| `前端对接-待建指标.md`                       | 指标相关接口对接                                                                                                      |
| `P1前端配合说明.md`                          | P1 规划 / 知识检索的前端配合                                                                                          |
| `structure-script.md`                        | 结构脚本语法与执行上下文                                                                                              |
| `datasource-autoload-params.md`              | 数据源自动加载与请求参数                                                                                              |
| `api-variable-writes.md`                     | 接口结果写变量的规则                                                                                                  |
| `component-registry-db.md`                   | 组件注册表落库                                                                                                        |
| `style-sets-and-design-tokens.md`            | 样式集与设计 token                                                                                                    |
| `editor-bootstrap-backend.md`                | 编辑器启动与后端引导                                                                                                  |
| `style-set-new-energy-shaanxi.md`            | 新能源陕西样式集                                                                                                      |
| `freerender-performance-refactor.md`         | FreeRender 渲染性能重构：依赖收敛（表达式上下文懒读）+ 单元素 config 缓存，含正确性不变量、验证清单与回滚策略         |
| `qiankun-child-app-design.md`                | 页面作为乾坤子应用：页面级开关、MicroProps、独立子应用 `apps/renderer-micro`、vite-plugin-qiankun 构建、父应用接入    |
| `page-template-module-binding-design.md`     | 页面模板与模块归属：模板记录归属模块、跨模块实例化的资源策略、模板预览 / 编辑、发布快照约束                           |
| `页面多环境部署-前端对接.md`                 | 页面环境（test / pre / prod）：publish / deploy / offline / versions 契约、各环境发布快照鉴权、管理端与渲染器前端适配 |
