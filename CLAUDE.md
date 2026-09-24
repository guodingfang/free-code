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
- **样式**: SCSS + Emotion CSS（`@emotion/css`）
- **拖拽**: vue3-dnd + react-dnd-html5-backend
- **代码编辑器**: Monaco Editor
- **分栏布局**: splitpanes
- **图表**: ECharts（`@free-code/plugins` 封装）
- **表格**: vxe-table / vxe-pc-ui
- **包管理**: pnpm workspace + turbo

## 常用命令

```bash
pnpm dev             # 启动所有应用 (turbo run dev)
pnpm dev:mock        # 启动 nitro mock server (端口 4000)
pnpm dev:editor      # 启动编辑器 (端口 9538)
pnpm dev:renderer    # 启动渲染器 demo
pnpm dev:admin       # 启动管理端
pnpm dev:playground  # 启动组件演练场
pnpm build           # 构建所有应用
pnpm lint            # ESLint 检查并修复
pnpm typecheck       # 类型检查
pnpm clean           # 清理 dist 产物
```

## Monorepo 结构

```text
apps/
├── admin                 # PC 管理端（登录/页面管理/用户·角色 RBAC/模板/看板/日志/设置）
├── editor                # 编辑器（设计时，核心应用）
├── renderer              # 渲染器 demo（运行时）
├── mock-server           # nitro mock server（端口 4000，提供全部 /api/* mock 接口）
└── component-playground  # 组件演练场

packages/
├── components            # 组件库 + 递归渲染引擎 FreeRender
├── renderer              # RendererRoot（渲染器入口，极简包装）
├── store                 # Pinia store（page / editor / user / counter）
├── types                 # 全部 TS 类型定义
├── ui                    # 通用 UI（CodeEditor / Tabs / Themes / Message / Empty / Button）
├── utils                 # createId / axios / parseStyle / style / color
├── plugins               # echarts / vxe-grid 封装
├── icons                 # iconify 图标封装
└── ai                    # AiChat 聊天组件（UI + mock 流式回复）

packages/internal/
└── vite-config           # 共享 Vite 配置 (createViteConfig)
```

> `packages/mock` 已于 2026-08 移除，演示数据与 mock 接口全部归整到 `apps/mock-server`。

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
└── index.ts                     # 统一导出所有组件 (供 FreeRender 按 type 动态查找)
```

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

> ⚠️ **当前数据模型仍是「elements 树 + elementsMap 双存储」**，尚未迁移到 `设计方案.md` v2 的「elementsMap 唯一数据源 + rootElements」。运行时引擎（表达式 `{{ }}` / 数据源加载 / 事件动作 / scopeCss 编译）也均未实现。完整差距分析与落地计划见 `docs/实现现状与落地计划.md`。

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
- `packages/utils/src/axios.ts` — Axios 实例（`HttpClient`，baseURL 读 `VITE_BASE_URL`，默认 `/api`）
- `packages/utils/src/parseStyle.ts` — CSS 字符串 → CSS 对象（基于 style-to-object）
- `packages/utils/src/style/` — CSS-in-JS 工具函数（`cs` 对象：原子化 class 简写），颜色/尺寸/布局工具
- `packages/utils/src/color.ts` — 颜色工具（hex/rgb 互转、明暗色）
- `apps/mock-server/utils/mockPageData.ts` — 编辑器默认 mock 页面数据（以 `pageData` 名义导出，供 `/api/demo` 与种子数据使用）
- `packages/icons/src/index.ts` — `RenderIcon` + 重导出 `lucide-vue-next` 图标

## Nitro mock server（apps/mock-server）

独立 nitro 2.13（**非 Nuxt**）HTTP mock 服务，端口 4000，为 admin / editor / renderer 提供全部 `/api/*` 接口（auth / pages / users / roles / templates / dashboard / logs / system）。

**目录约定**（独立 nitro：handler 在**顶层** `api/`，不是 Nuxt 的 `server/api/`；工具函数在 `utils/` 会被 nitro 自动导入，但 handler 仍显式 `import`）：

```text
apps/mock-server/
├── api/                  # handler（文件路径 → 路由，`.get`/`.post` 后缀定方法，`[id]` 动态段）
├── utils/                # db.ts(JSON 持久化+幂等播种) / seed-data.ts / response.ts(ok/fail) / auth.ts / log.ts / mockPageData.ts
├── nitro.config.ts       # compatibilityDate + output.dir（端口走 CLI `--port 4000`）
└── .data/                # 运行时 JSON 持久化（gitignore，可安全删除触发重新播种）
```

**关键行为**：
- 响应统一 `ApiResponse<T> = { code, data, message }`（`utils/response.ts` 的 `ok/fail`）。
- 持久化用 `node:fs` 写 `.data/*.json`；`seed()` 幂等且自愈——`.data` 被外部删除后下次读取自动重播种子。
- 每个变更接口内部调用 `writeLog` 记审计日志。
- 管理员 `admin/admin123`（全量权限 `*`）；普通 `user/user123`（dashboard/pages/templates/settings）。
- 切换真实后端时只替换各 app `src/api/*` 的函数体（签名不变）。

## 代码风格

- 组件使用 **JSX/TSX** 编写（`defineComponent` + `setup()` 返回 render 函数）
- 样式使用 `@emotion/css` 的 `css()` 函数，配合 `cs` 工具对象提供原子化 class
- Vite 配置 SCSS 全局注入：每个 SCSS 文件自动 `@use "@free-code/ui/src/styles/index.scss"`
- Prettier: 120 字符宽、单引号、2 空格缩进、trailing commas
- ESLint: vue3-recommended + TypeScript recommended + Prettier，允许 `any` 和非空断言
- Commitlint: conventional commits（`feat:` / `fix:` / 等）
