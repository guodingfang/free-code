# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 项目概述

这是一个**低代码页面搭建平台**（Low-Code Page Builder），基于 Vue 3 + TypeScript + Vite 构建。提供可视化拖拽编辑器，用户可以通过拖拽组件来搭建 Web 页面。

## 技术栈

- **框架**: Vue 3 (Composition API + JSX/TSX)
- **语言**: TypeScript
- **构建**: Vite 5
- **状态管理**: Pinia
- **路由**: Vue Router 4
- **UI 库**: Element Plus 2.8
- **样式**: SCSS + Emotion CSS (`@emotion/css`)
- **拖拽**: vue3-dnd + react-dnd-html5-backend
- **代码编辑器**: Monaco Editor
- **分栏布局**: splitpanes

## 常用命令

```bash
yarn dev          # 启动开发服务器 (端口 9538)
yarn build        # 类型检查 + 生产构建
yarn preview      # 预览生产构建
yarn lint         # ESLint 检查并自动修复 (src 目录下 .js/.ts/.vue/.tsx)
```

## 项目架构

### 入口与路由

```text
src/main.ts → App.tsx → RouterView
```

- `src/main.ts` — 挂载 Vue 应用, 注册 router、Pinia store、normalize.css、Element Plus 暗色主题
- `src/App.tsx` — 根组件，包裹 `ElConfigProvider` (中文 locale)、`KeepAlive`、路由视图

路由通过 `import.meta.glob` 自动收集 `src/router/modules/*.ts` 中的所有导出：

| 路径 | 说明 |
| --- | --- |
| `/home` | 首页 |
| `/demo` | 演示页 |
| `/editor` | 编辑器布局 (layout/editor) → 子路由 `/editor/index` |

### 编辑器 (`src/views/editor/`)

三栏布局 (splitpanes)，是整个平台的核心：

```text
├── LeftPanel (组件仓库/页面管理)     — 左侧面板
│   ├── ElementStore (系统组件 + 自定义组件)
│   ├── PageList (页面列表)
│   ├── PageTree (页面大纲树)
│   ├── PageData (页面 JSON 预览)
│   ├── PageInterface (页面接口配置)
│   └── PageVar (页面变量)
├── Editor (画布)                    — 中间编辑区
│   ├── ToolBar (工具栏: 缩放/设备预览等)
│   ├── Tool (选中/悬停高亮指示器)
│   └── Page → FreeRender (组件递归渲染)
└── RightPanel (属性/样式/事件/数据)   — 右侧配置面板
    ├── PropsConfig (属性配置)
    ├── StyleConfig (样式配置)
    ├── EventConfig (事件配置)
    └── ApiConfig (数据源配置)
```

### 组件系统 (`src/packages/`)

每个可渲染组件遵循**双导出模式**：

- `{Component}` — 运行时渲染组件 (`.tsx` 文件)
- `{Component}Config` — 编辑器默认配置 + 属性面板 Schema (`.ts` 文件)

```text
packages/
├── Abstract/BaseComponent.tsx    # 所有组件的基类 props 定义
├── Page/                         # 页面根组件 (包裹 FreeRender)
├── FreeRender/                   # 递归渲染引擎: 遍历 elements 树, 查找 elementsMap 渲染
├── Container/                    # 容器组件: Flex, Card, Form, Grid, Div
├── FormItems/                    # 表单组件: Input, InputNumber, Select, DatePicker 等
├── Functional/                   # 功能组件: Tabs, Tab
├── Scene/                        # 场景组件: SearchForm
├── types/index.ts               # 所有 TS 类型定义
│   ├── ComItemType              # 元素树节点 (id, type, name, parentId, elements[])
│   ├── ComponentType            # elementsMap 中的完整组件数据 (id, type, config, events, methods)
│   ├── ConfigType               # 组件配置 (props, scopeCss, scopeStyle, style, events, api)
│   ├── SchemaType               # 右侧面板表单 Schema 类型
│   ├── ApiType / EventType      # 接口/事件类型
│   └── IDragTarget / IDragTargetItem  # 拖拽类型
└── index.ts                      # 统一导出所有组件 (供 FreeRender 按类型名动态查找)
```

### 核心数据流

1. **页面数据模型**: `pageStore` (Pinia) 存储两份数据：
   - `elements: ComItemType[]` — 组件树（仅含 id/type/name/parentId，轻量递归结构）
   - `elementsMap: { [id]: ComponentType }` — 扁平 Map（每个组件的完整 config/props/style/events）

2. **渲染流程**: `Page` → `FreeRender` → 遍历 `elements` 树 → 从 `elementsMap[id]` 取完整配置 → 动态渲染 `Components[type]`

3. **编辑器交互**:
   - 选中: hover/click 通过 `data-id` 属性定位组件 → `editorStore.setSelectedElement()`
   - 拖入: vue3-dnd `useDrop` → `editorStore.addChildElements()` → 更新 elements 树 + elementsMap
   - 属性编辑: RightPanel 修改 → `editorStore.editElementProps/Style()` → 更新 elementsMap

4. **配置驱动**: 组件目录定义在 `src/config/components.ts`（左侧面板展示哪些组件）。每个组件的 `Schema.ts` 定义 `attrs` 数组（描述属性面板表单结构）、默认 `config`、`events`。

### Store 模块

| Store | 文件 | 职责 |
| --- | --- | --- |
| `usePageStore` | `src/store/modules/page.ts` | 页面数据 (elements 树, elementsMap, config, apis, events) |
| `useEditorStore` | `src/store/modules/editor.ts` | 编辑器状态 (selectedElement, 元素 CRUD 操作) |

### 目录缩写约定

- `@/` → `src/` （Vite alias + tsconfig paths）

### 关键工具模块

- `src/utils/util.ts` — `createId()` 生成组件唯一 ID
- `src/utils/style/` — CSS-in-JS 工具函数 (`cs` 对象: 常用 class 简写), 颜色/尺寸/布局工具
- `src/utils/axios.ts` — Axios 实例
- `src/mock/pageData.ts` — 编辑器默认 mock 页面数据

## 代码风格

- 组件使用 **JSX/TSX** 编写（非 SFC `.vue` 文件），`defineComponent` + `setup()` 返回 render 函数
- 样式使用 `@emotion/css` 的 `css()` 函数，配合 `cs` 工具对象提供原子化 class
- Vite 配置了 SCSS 全局注入: 每个 SCSS 文件自动 `@use` element 主题样式
- Prettier: 120 字符宽, 单引号, 2 空格缩进, trailing commas
- ESLint: vue3-recommended + TypeScript recommended + Prettier, 允许 `any` 和非空断言
- Commitlint: conventional commits
