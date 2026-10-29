# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 项目概述

这是一个**低代码页面搭建平台**（Low-Code Page Builder），基于 Vue 3 + TypeScript + Vite 构建。提供可视化拖拽编辑器，用户通过拖拽组件搭建 Web 页面。

仓库是一个 **pnpm + turborepo 的 monorepo**，包含多个应用（apps）与共享包（packages）。

## 技术栈

- **框架**: Vue 3（Composition API + JSX/TSX，非 SFC `.vue` 文件）
- **语言**: TypeScript
- **构建**: Vite + Vue TSX 插件
- **状态管理**: Pinia
- **路由**: Vue Router
- **UI 库**: Element Plus + 自研 `@free-code/ui` 包
- **样式**: Tailwind CSS v4（editor 与 admin 的界面层，CSS-first 配置）+ SCSS + Emotion CSS（`@emotion/css`，仅共享包与画布组件）
- **拖拽**: vue3-dnd + react-dnd-html5-backend
- **代码编辑器**: Monaco Editor
- **分栏布局**: splitpanes
- **图表**: ECharts（`@free-code/plugins` 封装）
- **表格**: vxe-table / vxe-pc-ui
- **包管理**: pnpm workspace + turbo

## 常用命令

```bash
pnpm dev             # 启动所有应用 (turbo run dev)
pnpm dev:editor      # 启动编辑器 (端口 9538)
pnpm dev:renderer    # 启动渲染器 demo
pnpm dev:admin       # 启动管理端
pnpm dev:playground  # 启动组件演练场
pnpm build           # 构建所有应用
pnpm lint            # ESLint 检查并修复
pnpm typecheck       # 类型检查
pnpm test            # 运行单元测试（vitest）
pnpm typecheck:tests # 测试用例的类型检查
pnpm clean           # 清理 dist 产物
```

## Monorepo 结构

```text
apps/
├── admin                 # PC 管理端（登录/页面管理/用户·角色 RBAC/模板/看板/日志/设置）
├── editor                # 编辑器（设计时，核心应用）
├── renderer              # 渲染器 demo（运行时）
└── component-playground  # 组件演练场

packages/
├── components            # 组件库 + 递归渲染引擎 FreeRender
├── renderer              # RendererRoot（渲染器入口，极简包装）
├── store                 # Pinia store（page / editor / user / counter）
├── types                 # 全部 TS 类型定义
├── ui                    # 通用 UI（CodeEditor / Tabs / Themes / Message / Empty / Button）
├── utils                 # createId / axios / parseStyle / color
├── plugins               # echarts / vxe-grid 封装
├── icons                 # iconify 图标封装
└── ai                    # AI 能力：stream(SSE) / chat(AI 助手) / assistant(轻量助手) / drafts(各场景归一) / scenes

packages/internal/
└── vite-config           # 共享 Vite 配置 (createViteConfig)
```

## 应用入口与路由

- `apps/editor/src/main.ts` → `App.tsx` → `layout/editor.tsx`（Header + RouterView）
- `apps/editor/src/App.tsx` — 根组件，包裹 `ElConfigProvider`（中文 locale）、`Transition` + `KeepAlive`
- 路由通过 `import.meta.glob` 自动收集 `apps/editor/src/router/modules/*.ts` 中导出的路由数组

| 编辑器路由 | 说明 |
| --- | --- |
| `/editor` | 编辑器布局（layout/editor）→ 重定向 `/editor/index` |
| `/editor/index` | 编辑器三栏页面（views/editor） |

## 编辑器架构（apps/editor/src/views/editor/）

三栏布局（splitpanes），外层包 `DndProvider`（vue3-dnd HTML5Backend）：

```text
├── LeftPanel (左侧面板，tab 切换)
│   ├── ElementStore (组件仓库: SystemElement + CustomElement)
│   ├── PageTree   (页面大纲树，支持拖拽调整层级)
│   ├── PageData   (页面 JSON 预览/编辑)
│   ├── PageInterface (页面接口配置)   ← 目前为桩
│   ├── PageVar    (页面变量)          ← 目前为桩
│   └── 设置
├── Editor (画布，中间编辑区)
│   ├── ToolBar (工具栏: 缩放/撤销重做/历史/全屏)
│   ├── Tool (选中/悬停高亮指示器)
│   └── EditorFreeRender (画布渲染，额外叠加拖放/选中能力)
└── RightPanel (右侧配置面板)
    ├── PropsConfig (属性配置)
    ├── StyleConfig (样式配置)
    ├── EventConfig (事件配置)         ← 目前为桩
    └── ApiConfig   (数据源配置)        ← 目前为桩
```

## 组件系统（packages/components/）

每个可渲染组件遵循**双导出模式**：

- `{Component}` — 运行时渲染组件（`.tsx` 文件，继承 `Abstract/BaseComponent`）
- `{Component}Config` — 编辑器默认配置 + 属性面板 Schema（`.ts` 文件）

```text
packages/components/src/
├── Abstract/BaseComponent.tsx   # 组件基类 props 定义 (componentRef/id/type/config/elements)
├── Page/                        # 页面根组件（包裹 FreeRender）
├── FreeRender/                  # 递归渲染引擎：遍历 elements 树，从 elementsMap 取 config 渲染
├── Container/                   # 容器组件: Page, TabPanelPage, Card, Form, Flex, Grid, Div
├── FormItems/                   # 表单组件: Input, InputNumber, Select, DatePicker, Switch 等 15 个
├── LayoutComp/                  # 布局组件: Row, Col, Space, Divider
├── Charts/                      # 图表组件: Pie/Line/Column/Bar/TinyLine/TinyColumn/Progress/RingProgress
├── Functional/                  # 功能组件: Tabs, Tab, Button
├── BasicComp/                   # 基础组件: Image, Title, Text, Link
├── Scene/                       # 场景组件: SearchForm, TablePro, ChartPro
└── index.ts                     # 桶入口：导出轻量组件 + 注册表；不导出 Scene / Charts 运行时组件
```

⚠️ **`Scene`（vxe-table）与 `Charts`（echarts）不进桶入口**，只用 `componentRegistry`（异步 loader）取运行时组件、`configRegistry`（纯数据 Schema）取配置。桶入口一旦 `export *` 它们，任何 `import { … } from '@free-code/components'` 的模块（renderer 的 RendererRoot、editor 的画布 EditorFreeRender / PropsConfig / DragElementItem）都会在首屏把 vxe + echarts 整包拽进来（dev 下约 12MB）。同理：**不要 `import * as Components`**——静态 `import *` 无法被裁剪；也不要从 `@free-code/flow`、`@free-code/ui` 的桶入口取重依赖（`@free-code/flow` 桶带 vue-flow + monaco，`CodeEditor` 走 `@free-code/ui/src/CodeEditor` 深导入 + `defineAsyncComponent`）。

**Schema.ts 结构**（以 `{Component}Config` 导出）：

```typescript
export default {
  attrs: SchemaType[],   // 右侧属性面板表单描述
  config: ConfigType,    // 默认配置 (props/style/scopeCss/scopeStyle/events/api/source)
  events: EventDecl[],   // 组件能力声明 (事件列表)
  slots: ComponentSlotDef[], // 组件插槽声明 (具名插槽，如 Card 的 header/footer)
};
```

组件注册表（左侧面板展示哪些组件）：`apps/editor/src/config/components.ts`。

## 核心数据流

1. **页面数据模型**: `usePageStore`（Pinia）存储两份数据，**职责严格分离**：
   - `elements: ComItemType[]` — 组件树，**结构唯一来源**（轻量递归结构，含 `slots` 具名插槽）
   - `elementsMap: { [id]: ComponentEntryType }` — 扁平 Map，**只存组件自身数据**（config/props/style/events/name/parentId），**不内嵌子结构**
   - 因此：要结构走 `elements` 树，要数据按 id 查 `elementsMap`。需要「结构 + 数据」一起拿的场合（复制、插入、抽取组合组件）用 `cloneElementTree`（走树拿结构、按 id 查表拿数据）作模板
   - `ComponentEntryType = Omit<ComponentType, 'elements' | 'slots'> & { elements?: never; slots?: never }`：`never` 标记让「往表里写子结构」和「从表里递归读子结构」都变成编译错误
   - 存量页面（历史数据里条目内嵌着整棵子树）在 `setPageData` 里由 `normalizeElementsMap` 剥离一次，首次保存即落库为扁平结构

2. **渲染流程**: `Page` → `FreeRender` → 遍历 `elements` 树 → 从 `elementsMap[id]` 取完整 config → 动态渲染 `Components[type]`（支持 default 插槽 + 具名插槽）

3. **编辑器交互**:
   - 选中: hover/click 通过 `data-id` 属性定位组件 → `editorStore.setSelectedElement()`
   - 拖入: vue3-dnd `useDrop` → `editorStore.addChildElements()`
   - 属性编辑: RightPanel 修改 → `editorStore.editElementProps/Style()`

4. **撤销/重做**: `editorStore` 维护 `_historyPast/_historyFuture` 快照栈（elements + elementsMap 深拷贝），上限 50，支持 `jumpToHistory` 与 Ctrl+Z / Ctrl+Shift+Z。

> ⚠️ **当前数据模型仍是「elements 树 + elementsMap 双存储」**，尚未迁移到「elementsMap 唯一数据源 + rootElements」。运行时引擎（表达式 `{{ }}` / 数据源加载 / 事件动作 / scopeCss 编译）也均未实现。

## Store 模块（packages/store/）

| Store | 文件 | 职责 |
| --- | --- | --- |
| `usePageStore` | `modules/page.ts` | 页面数据 (elements 树, elementsMap, config, apis, events) |
| `useEditorStore` | `modules/editor.ts` | 编辑器状态 (selectedElement, 元素 CRUD, 撤销重做历史) |
| `useUserStore` | `modules/user.ts` | 用户状态 |
| `useCounterStore` | `modules/counter.ts` | 示例 counter |

元素 CRUD 的树操作工具在 `modules/editor/treeUtils.ts`（findNodeById/removeNodeFromTree/insertAfter/swapSibling/collectDescendantIds）与 `cloneUtils.ts`（子树克隆 + ID 重映射）。

## 目录缩写 / 别名约定

- `@/` → 各 app 的 `src/`（由 `packages/internal/vite-config` 注入）
- `@free-code/*` → workspace 包（如 `@free-code/store`、`@free-code/components`、`@free-code/types`、`@free-code/utils`、`@free-code/plugins`、`@free-code/ui`、`@free-code/ai`、`@free-code/icons`、`@free-code/renderer`）
- 各 app 的 API client 放各自 `src/api/*`（非共享包）：admin / editor / renderer 各一套 `request.ts` + 领域模块
- 编辑器 vite.config 额外把 `@free-code/ui/src` 别名指向源码，实现 monaco 按需加载

## 关键工具模块

- `packages/utils/src/createId.ts` — `createId(type)` 生成组件唯一 ID
- `apps/editor/src/style/tailwind.css` — editor 的 Tailwind v4 入口（只引 theme + utilities，**不引 preflight**；语义 token 映射到运行时 CSS 变量）
- `apps/editor/src/utils/cn.ts` — Tailwind 类名合并（过滤假值 + 空格连接；需要冲突消解时再换 tailwind-merge）
- `apps/admin/src/style/tailwind.css` — admin 的 Tailwind v4 入口（分层模型与 editor 一致，`@source '../'` 扫 admin 源码；语义 token 映射到 `@free-code/ui` 运行时注入的 CSS 变量）
- `apps/admin/src/utils/cn.ts` — 与 editor 同实现的类名合并
- `packages/utils/src/pageApiRequest.ts` — 页面接口专用的 Axios 实例（`pageApiClient`，baseURL 读 `VITE_BASE_URL`，默认 `/api`）
- `packages/utils/src/platformRequest.ts` — 平台请求客户端工厂（`createPlatformRequestClient`：token 注入 / 1002 换牌 / 解包 / 错误提示），editor / admin / renderer / store 共用
- `packages/utils/src/parseStyle.ts` — CSS 字符串 → CSS 对象（基于 style-to-object）
- `packages/utils/src/color.ts` — 颜色工具（hex/rgb 互转、明暗色）
- `packages/icons/src/index.ts` — `RenderIcon` + 重导出 `lucide-vue-next` 图标

## 生产构建分块

`packages/internal/vite-config` 的 `codeSplitting` 只给 **vue 家族 / element-plus / dnd** 建组，三组都保持默认的 `includeDependenciesRecursively: true`：

- **不要设 `includeDependenciesRecursively: false`**（旧配置）：组内模块的依赖会被甩到别的 chunk，反过来形成 chunk 之间的循环 import。生产包里模块初始化顺序被打乱，`BaseComponent` 顶层调用 `defineComponent` 时 `isFunction` 还没赋值 → 启动即白屏 `TypeError: isFunction is not a function`（dev 下看不出来）。
- **不要给 monaco 建组**：递归会把 vite 的 `\0vite/preload-helper.js` 吞进 monaco 组，而入口静态 import 这个 helper → monaco 被迫首屏加载。`CodeEditor` 走 `defineAsyncComponent` + `v-if` 门控，交给自动分块即可。

验证生产包：`npx vite build` → `npx vite preview` → 打开页面确认 `#app` 有内容且无异常；editor 首屏不应出现 `echarts` / `TablePro` / monaco chunk。

## 后端接口

三个 app 的 `/api` 由各自 `vite.config.ts` 代理到真实网关 `http://192.168.9.147:8080`（Spring Cloud 网关）。

- **成败看响应体 `code`，不看 HTTP 状态码**：业务失败也返回 HTTP 200。信封 `ApiResponse<T> = { code, data, message }`，码表与解信封工具在 `packages/utils/src/apiEnvelope.ts`（`API_ERROR_MESSAGES` / `unwrap`）。
- 接口契约以网关的 `/v3/api-docs` 为唯一事实来源，仓库里不留快照；用 `.claude/skills/api-spec-sync` 审计前端调用点与规格是否对得上。
- 各 app 的 API client 放各自 `src/api/*`，函数签名与后端契约对齐。

## 代码风格

- 组件使用 **JSX/TSX** 编写（`defineComponent` + `setup()` 返回 render 函数）
- **样式分层**（按「谁来消费这份样式」划分，不要混用）：
  - **editor 全部自绘界面** → Tailwind utilities（入口 `apps/editor/src/style/tailwind.css`，写 class 字符串，条件拼接用 `cn()`；`apps/editor/src` 下不使用 Emotion）
  - **editor 里 Element Plus 内部节点覆盖** → 普通 CSS 类，集中在 `apps/editor/src/style/element-plus-skin.css`（不进入任何 `@layer`，类名字符串从 `views/editor/styles/editorUi.ts` 导出，如 `editor-surface` / `editor-left-rail`）
  - **admin 的视图层（`apps/admin/src/views`）** → 与 editor 同一套 Tailwind 规范（入口 `apps/admin/src/style/tailwind.css`，`cn()` 在 `apps/admin/src/utils/cn.ts`；`views` 下不使用 Emotion）
  - **admin 的 Element Plus / 外壳覆盖** → 分两个文件（普通 CSS/SCSS，未分层）：组件级细节在 `apps/admin/src/style/element-plus.scss`；外壳与 EP 全局密度/皮肤在 `apps/admin/src/style/admin-shell.scss`。后者由 `index.scss` 按 `sidebar → admin-shell → dark` 顺序 `@use`，必须晚于 `sidebar.scss`（同权重靠顺序赢）、早于 `dark.scss`（深色主题靠 `!important` 变量仍要赢），**不要把外壳规则挪进 `element-plus.scss`**。另：`reset.scss` 整份在 `@layer base` 内，且 `tailwind.css` 必须是 `main.ts` 的第一个样式导入（否则 base 层会排到 utilities 之后）
  - **真正由运行时数据决定的尺寸/位置** → 原生 `style` 对象（如画布宽度 `pageWidth`），不为此引入 Emotion
  - **被拖进画布的组件（`packages/components` 等渲染链）** → 保持原样，只用原生 `style` 对象或 Emotion，**不引入 Tailwind**
  - **共享包（ui / renderer / ai 等）与 renderer app** → 只用原生 `style` 对象或 Emotion，**不引入 Tailwind**（它们不经过 editor / admin 的 Tailwind 扫描）
  - 旧的 `cs` 原子样式对象（原 `packages/utils/src/style/`）已删除，**不要恢复**
- **颜色只走语义 token**：唯一来源是 `packages/ui/src/Themes/tokenCatalog.ts`（浅 / 深成对，参考 shadcn-vue 的 zinc 灰阶），themeState 计算后内联到 `<html>`，EP / vxe / Tailwind / 业务组件全部取同一组变量。语义：`--background-color` = 表面（卡片/面板/外壳）、`--background-color-subtle` = 次级面（栏位/表头/条纹）、`--background-color-emphasis` = 画布；深色下由暗到亮依次是 画布 → 表面 → 次级面 → hover → active。**不要在 CSS 里用 `!important` 改 token 值**（内联样式永远赢，写了就是第二份真值），需要新颜色就进 catalog；外壳/页签/菜单也不写第二套深色配色，`dark.scss` 只留 EP dark css-vars 的引入与个别投影差异；admin 侧栏只保留 `data-theme="light"` 一套 token 皮肤（pure-admin 的多套彩色皮肤与 `setEpThemeColor` 已移除，主色只由 catalog 决定）；editor 的本地 token 覆盖只持久化与默认值不同的键（`free-code:theme-tokens-v2`），升级 catalog 后旧值不会残留
- 组件里不要写 `dark:` 变体：浅深差异全部由 token 承担
- ⚠️ Tailwind utilities 位于 `@layer utilities`，而 Element Plus / normalize / Emotion 的 CSS 未分层，**未分层规则无条件压过分层 utilities**。给 EP 组件调外层尺寸/间距时用 important 后缀（如 `mb-2!`、`w-19.5!`），或换掉带默认值的 EP 外壳元素；EP 内部节点（`.el-input__wrapper` 等）不要硬写任意变体，放进各自的 skin 文件（editor 用 `element-plus-skin.css`，admin 用 `element-plus.scss`）
- ⚠️ 分层内的 utility 之间**没有「后写覆盖先写」**：同一属性（如 `bg-transparent` 与 `bg-primary/15`）同时挂在一个元素上时，胜负由 Tailwind 的生成顺序决定，与 class 书写顺序无关。条件互斥的样式要么拆成 `cn(base, active ? activeClass : idleClass)` 的互斥分支，要么把选中态写成 `data-[active=true]:` 变体（属性选择器权重更高）
- ⚠️ `normalize.css` 已在 `apps/editor/src/style/tailwind.css` 里以 `@import 'normalize.css' layer(base)` 引入（**不要再从 main.ts 直接 import**）：未分层的 `button { font-size: 100% }` 会压掉按钮上的 `text-[12px]`。同理，覆盖 EP 时若选择器权重与 EP 打平（如 `.el-tabs--left .el-tabs__item.is-left`），靠加载顺序分胜负，需加一层选择器（`> .el-tabs__header`）稳定压住
- Vite 配置 SCSS 全局注入：每个 SCSS 文件自动 `@use "@free-code/ui/src/styles/index.scss"`
- Prettier: 120 字符宽、单引号、2 空格缩进、trailing commas
- ESLint: vue3-recommended + TypeScript recommended + Prettier，允许 `any` 和非空断言
- Commitlint: conventional commits（`feat:` / `fix:` / 等）
