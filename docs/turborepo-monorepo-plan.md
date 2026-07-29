# Turborepo Monorepo 重构技术方案

## Context

当前项目是一个单体 Vue 3 + Vite 应用，所有代码混合在 `src/` 下。编辑器（拖拽搭建）、组件库（运行时渲染 + Schema 配置）、页面渲染引擎耦合在一起。

重构目标：使用 pnpm + Turborepo 将项目拆分为独立的 apps 和 packages，实现：
- `packages/components` — 低代码组件库（**独立 npm 包产品**，含全部渲染组件 + Schema 配置 + FreeRender 引擎）
- `packages/ui` — 通用 UI 组件（内部共享包，Button/Tabs/CodeEditor/Themes 等，editor/renderer/admin 共用）
- `apps/admin` — 页面管理后台（页面 CRUD、列表、发布/下线、分类管理）
- `apps/editor` — 可视化编辑器（消费组件库的 Schema + 运行时 + ui）
- `apps/renderer` — 页面运行时（消费组件库的运行时 + ui，零拖拽依赖）
- `apps/component-playground` — 组件库独立开发/调试环境
- 共享包：`@free-code/types`、`@free-code/utils`、`@free-code/store`、`@free-code/ui`

## 依赖分析结论

经过深度分析，当前代码的模块边界如下：

### 运行时组件（`packages/Container/`, `FormItems/`, `Functional/`, `Scene/`）
- 全部是"纯渲染" Vue 组件，**零 store 依赖**，只接收 props
- 每个组件遵循双导出模式：`ComponentName.tsx`（渲染器）+ `Schema.ts`（编辑器配置数据）

### 编辑器（`views/editor/`）
- **只在一个地方**引用了渲染器组件：`Editor/index.tsx` 中的 `Page`
- 其他全部使用 Config/Schema 导出和类型定义
- `DragElementItem` 和 `PropsConfig` 动态查找 `Components[(type + 'Config')]`

### 关键边界问题
| 问题 | 当前位置 | 影响 |
|------|----------|------|
| `FreeRender/Render.tsx` | 同时依赖 `vue3-dnd` 和 `editorStore` | 渲染器不需要拖拽 |
| `Tabs/TabSetting.tsx` | 在 packages 内但依赖 `editorStore` | 唯一打破边界的 Schema 文件 |
| `utils/color.ts` | 内部调用 `MessageWarning` UI 组件 | 工具函数不应调用 UI |
| `utils/util.ts` | 混合了共享和编辑器专用函数 | 需要拆分 |
| `components/Empty/EmptySlots.tsx` | 编辑器专用（拖拽占位提示） | 渲染器不需要 |

## 最终目录结构

```text
free-code/
├── pnpm-workspace.yaml
├── package.json               # 根：workspaces, scripts, 共享 devDeps
├── turbo.json
├── tsconfig.base.json         # 共享 TS 配置
├── .eslintrc.cjs / .prettierrc / .husky/
│
├── apps/
│   ├── editor/                # 低代码编辑器 SPA
│   │   ├── package.json
│   │   ├── vite.config.ts     # 含 monaco/dnd/splitpanes 插件
│   │   ├── index.html
│   │   └── src/
│   │       ├── main.ts / App.tsx
│   │       ├── router/        # /editor 路由
│   │       ├── layout/        # editor shell + Header
│   │       ├── views/editor/  # LeftPanel | Editor(canvas) | RightPanel
│   │       ├── config/
│   │       │   ├── components.ts          # 组件注册表（分类目录）
│   │       │   └── schemas/               # 所有组件的 Schema 配置
│   │       │       ├── index.ts           # Schema 注册表 (替代动态 Config 查找)
│   │       │       ├── Page.ts / Flex.ts / Card.ts / Div.ts / Form.ts / Grid.ts
│   │       │       ├── Input.ts / InputNumber.ts / Select.ts / DatePicker.ts
│   │       │       └── Tabs.ts / Tab.ts / SearchForm.ts
│   │       ├── components/
│   │       │   ├── EmptySlots.tsx         # 拖拽占位
│   │       │   ├── TabSetting.tsx         # Tabs 编辑组件（迁入）
│   │       │   └── EditorFreeRender.tsx   # 增强版 FreeRender (含 dnd 拖放)
│   │       ├── utils/editor.ts        # checkComponentType, getBoundingClientRect
│   │       ├── mock/pageData.ts
│   │       └── assets/                # 暗色主题, element 覆盖, splitpanes css
│   │
│   ├── admin/                 # 页面管理后台 SPA
│   │   ├── package.json
│   │   ├── vite.config.ts     # 轻量：vue + jsx + element-plus (无 dnd/monaco/splitpanes)
│   │   ├── index.html
│   │   └── src/
│   │       ├── main.ts / App.tsx
│   │       ├── router/        # /admin/pages, /admin/templates, /admin/settings
│   │       ├── layout/        # Admin shell + Sidebar + Header
│   │       ├── views/
│   │       │   ├── pages/     # 页面列表、创建、编辑（跳转 editor）
│   │       │   ├── templates/ # 模板管理
│   │       │   └── settings/  # 分类、权限等
│   │       ├── api/           # 页面 CRUD API
│   │       └── mock/          # mock 数据（开发阶段）
│   │
│   ├── renderer/              # 页面预览/发布 SPA
│       ├── package.json
│       ├── vite.config.ts     # 最小化：仅 vue + jsx (无 dnd/monaco/splitpanes)
│       ├── index.html
│       └── src/
│           ├── main.ts / App.tsx
│           ├── router/        # /home, /demo
│           ├── views/         # home, demo
│           └── mock/pageData.ts
│
│   └── component-playground/  # 组件库独立开发/调试环境
│       ├── package.json
│       ├── vite.config.ts     # Storybook 或独立 Vite dev server
│       ├── index.html
│       └── src/
│           ├── main.ts
│           └── examples/      # 各组件独立 demo 页面
│               ├── Flex.demo.tsx
│               ├── Form.demo.tsx
│               ├── Input.demo.tsx
│               └── ...
│
└── packages/
    ├── types/                 # @free-code/types
    │   └── src/index.ts       # 所有类型 (ComItemType, ComponentType, ConfigType, SchemaType...)
    │
    ├── utils/                 # @free-code/utils
    │   └── src/
    │       ├── style/*        # cs 对象, colors, size, scale, layout, other
    │       ├── createId.ts    # 从 util.ts 提取
    │       ├── parseStyle.ts  # 从 util.ts 提取
    │       ├── color.ts       # FIX: 移除 MessageWarning, 返回 null 代替
    │       └── axios.ts       # HTTP client
    │
    ├── store/                 # @free-code/store (只导出 defineStore 定义，不创建 pinia 实例)
    │   ├── package.json
    │   ├── tsconfig.json
    │   └── src/
    │       ├── index.ts        # 只 re-export stores，不调用 createPinia()
    │       └── modules/
    │           ├── page.ts     # usePageStore (核心数据模型)
    │           ├── editor.ts   # useEditorStore (编辑器专用)
    │           ├── user.ts     # stub
    │           └── counter.ts  # stub
    │
    ├── ui/                    # @free-code/ui (内部共享：通用 UI 组件，editor/renderer/admin 共用)
    │   ├── package.json
    │   ├── tsconfig.json
    │   └── src/
    │       ├── index.ts
    │       ├── Button.tsx / Tabs.tsx / Message.tsx   # 基础 UI
    │       ├── Empty/Empty.tsx
    │       ├── CodeEditor/*   # Monaco 编辑器封装
    │       ├── Themes/*       # 主题切换
    │       ├── Form/*         # InputUnit, RadioButtonImage
    │       └── styles/        # Element Plus 主题覆盖
    │           ├── index.scss # 亮色主题变量
    │           └── dark.scss  # 暗色主题变量
    │
    └── components/            # @free-code/components (npm 发布：纯运行时组件，不含 Schema)
        ├── package.json
        ├── tsconfig.json
        └── src/
            ├── index.ts       # 统一注册表 * as Components（只导出渲染器）
            ├── Abstract/BaseComponent.tsx    # 所有低代码组件的基类
            ├── FreeRender/    # 纯渲染版本 (无 vue3-dnd, 无 editorStore)
            ├── Page/Page.tsx  # 页面根组件
            ├── Container/     # Flex.tsx, Card.tsx, Form.tsx, Grid.tsx, Div.tsx
            ├── FormItems/     # Input.tsx, InputNumber.tsx, Select.tsx, DatePicker.tsx
            ├── Functional/    # Tabs.tsx, Tab.tsx
            └── Scene/         # SearchForm.tsx
        # 只包含 .tsx 渲染器，不含 Schema.ts 配置文件
```

所有 Schema 配置（`.ts` 文件）迁入 `apps/editor/src/config/schemas/`，作为编辑器的组件配置层。
```

## 包依赖关系图

```text
@free-code/types (无依赖)
       │
  ┌────┼──────────┐
  v    v          v
@free-code/utils  @free-code/store  @free-code/ui (内部共享，不发布 npm)
  │    │            │                  │
  └────┼────────────┘                  │
       v                               │
  @free-code/components ◄──────────────┘ (不依赖 ui)
       │                               │
  ┌────┴────────────┬──────────────┐   │
  v                 v              v   v
apps/admin    apps/editor    apps/renderer    apps/component-playground
```

| 包 | 内部依赖 | 关键外部依赖 |
|---|---|---|
| `@free-code/types` | 无 | `vue` (peer) |
| `@free-code/utils` | types | `lodash`, `style-to-object`, `axios` |
| `@free-code/store` | types, utils | `pinia`, `lodash` |
| `@free-code/ui` | types, utils | `vue`, `element-plus`, `@emotion/css`, `monaco-editor` |
| `@free-code/components` | types, utils, store | `vue`, `element-plus`, `@emotion/css`, `lodash` |
| `apps/admin` | components, store, ui, utils, types | `vue`, `vue-router`, `element-plus`, `axios` |
| `apps/editor` | 全部 packages | `vue3-dnd`, `react-dnd-html5-backend`, `splitpanes` |
| `apps/renderer` | 全部 packages | **无** vue3-dnd/splitpanes/monaco |
| `apps/component-playground` | components, ui, utils | `vue`, `vite` |

## npm 发布策略

### 发布范围

**只发布低代码组件库**：`@free-code/components` → npm。它运行时依赖 `types`/`utils`/`store`，这三个也需要一起发布。

`@free-code/ui` **不发布** — 它是内部 workspace 包，仅供 editor/renderer/admin 内部使用。

发布顺序（按依赖关系）：`types` → `utils` → `store` → `components`

### `@free-code/components` 的 package.json

```json
{
  "name": "@free-code/components",
  "version": "1.0.0",
  "main": "./dist/index.js",
  "module": "./dist/index.mjs",
  "types": "./dist/index.d.ts",
  "exports": {
    ".": {
      "import": "./dist/index.mjs",
      "require": "./dist/index.js",
      "types": "./dist/index.d.ts"
    }
  },
  "files": ["dist"],
  "publishConfig": { "access": "public" },
  "peerDependencies": {
    "vue": "^3.4.0",
    "element-plus": "^2.8.0",
    "@emotion/css": "^11.0.0"
  },
  "dependencies": {
    "@free-code/types": "workspace:*",
    "@free-code/utils": "workspace:*",
    "@free-code/store": "workspace:*"
  }
}
```

注意：`workspace:*` 在 `pnpm publish` 时自动替换为实际版本号。`@free-code/ui` **不在** dependencies 中——低代码组件库不依赖它。

### 两包的职责对比

| | `@free-code/components` (npm 发布) | `@free-code/ui` (内部) |
|---|---|---|
| **定位** | 低代码组件库产品 | 通用 UI 工具包 |
| **内容** | Flex/Card/Form/Input/Select/Tabs + Schema + FreeRender 引擎 | Button/Tabs/Message/Empty/CodeEditor/Themes/Form widgets |
| **谁用** | editor, renderer, 外部 npm 用户 | editor, renderer, admin (内部三个 app) |
| **发布到 npm** | ✅ 是 | ❌ 否 |
| **特征** | 遵守 BaseComponent 规范，可被 FreeRender 递归渲染 | 普通的 Vue 组件，独立使用 |

## packages 构建策略

每个 package 包含 `.tsx`/`.ts` 文件，不能只用 `tsc`，采用 **Vite library mode** 构建：

| Package | 构建方式 | 发布到 npm | 说明 |
|---------|---------|-----------|------|
| `@free-code/types` | `tsc --declaration --emitDeclarationOnly` | ✅ | 纯类型 |
| `@free-code/utils` | `tsc --declaration --emitDeclarationOnly` + 源码 | ✅ | 纯 JS/TS |
| `@free-code/store` | `tsc --declaration --emitDeclarationOnly` + 源码 | ✅ | Pinia stores |
| `@free-code/ui` | Vite library mode | ❌ 内部包 | 通用 UI 组件 |
| `@free-code/components` | Vite library mode | ✅ npm 产品 | 低代码组件库 |

各 package 的 `tsconfig.json` 都 extends 根 `tsconfig.base.json`。

## Pinia 实例创建

`packages/store/src/index.ts` **只导出 store 定义**，不创建 Pinia 实例：

```ts
// packages/store/src/index.ts
export { usePageStore } from './modules/page'
export { useEditorStore } from './modules/editor'
export { useUserStore } from './modules/user'
// 不调用 createPinia() —— 由各个 app 自行创建
```

各 app 在自己的 `main.ts` 中创建实例：

```ts
// apps/editor/src/main.ts
import { createPinia } from 'pinia'
const pinia = createPinia()
app.use(pinia)
```

## 主题文件归属

| 文件 | 归属 | 原因 |
|------|------|------|
| `assets/styles/element/index.scss` | `@free-code/ui/src/styles/index.scss` | 亮色主题变量覆盖，admin/editor/renderer 都需要 |
| `assets/styles/element/dark.scss` | `@free-code/ui/src/styles/dark.scss` | 暗色主题变量覆盖，同上 |
| `assets/styles/splitpanes.scss` | `apps/editor/src/assets/` | 只有 editor 使用 splitpanes |

各 app 的 `vite.config.ts` 通过 SCSS `additionalData` 注入主题：

```ts
// 共享配置
css: {
  preprocessorOptions: {
    scss: {
      additionalData: `@use "@free-code/ui/src/styles/index.scss" as *;`,
    },
  },
}
```

## 完整文件映射表

### 源码 → packages

| 源路径 | 目标路径 | 备注 |
|--------|---------|------|
| `src/packages/types/index.ts` | `packages/types/src/index.ts` | 无修改 |
| `src/utils/style/*` | `packages/utils/src/style/*` | 无修改 |
| `src/utils/util.ts` → `createId` | `packages/utils/src/createId.ts` | 提取 |
| `src/utils/util.ts` → `parseStyle` | `packages/utils/src/parseStyle.ts` | 提取 |
| `src/utils/color.ts` | `packages/utils/src/color.ts` | **需修复**: 移除 MessageWarning |
| `src/utils/axios.ts` | `packages/utils/src/axios.ts` | 无修改 |
| `src/store/modules/page.ts` | `packages/store/src/modules/page.ts` | 更新 import 路径 |
| `src/store/modules/editor.ts` | `packages/store/src/modules/editor.ts` | 更新 import 路径 |
| `src/store/modules/user.ts` | `packages/store/src/modules/user.ts` | 无修改 |
| `src/store/modules/counter.ts` | `packages/store/src/modules/counter.ts` | 无修改 |
| `src/store/index.ts` | `packages/store/src/index.ts` | **需修改**: 移除 createPinia() |
| `src/components/Button.tsx` | `packages/ui/src/Button.tsx` | 更新 import |
| `src/components/Tabs.tsx` | `packages/ui/src/Tabs.tsx` | 更新 import |
| `src/components/Message.tsx` | `packages/ui/src/Message.tsx` | 无修改 |
| `src/components/Empty/Empty.tsx` | `packages/ui/src/Empty/Empty.tsx` | 无修改 |
| `src/components/Empty/index.ts` | `packages/ui/src/Empty/index.ts` | 只导出 Empty |
| `src/components/CodeEditor/*` | `packages/ui/src/CodeEditor/*` | 更新 import |
| `src/components/Themes/*` | `packages/ui/src/Themes/*` | 更新 `@/utils/color` → `@free-code/utils` |
| `src/components/Form/*` | `packages/ui/src/Form/*` | 更新 import |
| `src/components/index.ts` | `packages/ui/src/index.ts` | 更新 export 路径 |
| `src/assets/styles/element/index.scss` | `packages/ui/src/styles/index.scss` | 主题文件 |
| `src/assets/styles/element/dark.scss` | `packages/ui/src/styles/dark.scss` | 主题文件 |
| `src/packages/index.ts` | `packages/components/src/index.ts` | 更新 re-export 路径（只导出渲染器） |
| `src/packages/Abstract/*` | `packages/components/src/Abstract/*` | 更新 import |
| `src/packages/Page/Page.tsx` | `packages/components/src/Page/Page.tsx` | 更新 import |
| `src/packages/FreeRender/*` | `packages/components/src/FreeRender/*` | **纯渲染版**: 移除 useEditorStore/useDrop/EmptySlots |
| `src/packages/Container/*/**.tsx` | `packages/components/src/Container/*/` | 只复制 .tsx 文件 |
| `src/packages/FormItems/*/**.tsx` | `packages/components/src/FormItems/*/` | 只复制 .tsx 文件 |
| `src/packages/Functional/Tab/Tab.tsx` | `packages/components/src/Functional/Tab/Tab.tsx` | |
| `src/packages/Functional/Tabs/Tabs.tsx` | `packages/components/src/Functional/Tabs/Tabs.tsx` | |
| `src/packages/Scene/SearchForm/SearchForm.tsx` | `packages/components/src/Scene/SearchForm.tsx` | 扁平化

### 源码 → apps/editor

| 源路径 | 目标路径 | 备注 |
|--------|---------|------|
| `src/main.ts` | `apps/editor/src/main.ts` | 更新所有 import 路径 |
| `src/App.tsx` | `apps/editor/src/App.tsx` | 更新 import |
| `src/router/index.ts` | `apps/editor/src/router/index.ts` | 更新 import |
| `src/router/modules/index.ts` | `apps/editor/src/router/modules/index.ts` | glob import 保持不变 |
| `src/router/modules/edit.ts` | `apps/editor/src/router/modules/edit.ts` | 更新 import |
| `src/layout/*` | `apps/editor/src/layout/*` | 更新 import |
| `src/views/editor/*` | `apps/editor/src/views/editor/*` | 更新 import |
| `src/config/components.ts` | `apps/editor/src/config/components.ts` | 组件注册表 |
| — (新建) | `apps/editor/src/config/schemas/index.ts` | Schema 注册表 |
| `src/packages/Page/Schema.ts` | `apps/editor/src/config/schemas/Page.ts` | Page 配置 |
| `src/packages/Container/*/Schema.ts` | `apps/editor/src/config/schemas/{Flex,Card,Div,Form,Grid}.ts` | 容器组件配置 |
| `src/packages/FormItems/*/Schema.tsx` | `apps/editor/src/config/schemas/{Input,InputNumber,Select,DatePicker}.ts` | 表单组件配置 |
| `src/packages/Functional/Tabs/Schema.tsx` | `apps/editor/src/config/schemas/Tabs.ts` | 改为直接 import TabSetting |
| `src/packages/Functional/Tab/Schema.tsx` | `apps/editor/src/config/schemas/Tab.ts` | Tab 配置 |
| `src/packages/Scene/SearchForm/Schema.tsx` | `apps/editor/src/config/schemas/SearchForm.ts` | SearchForm 配置 |
| `src/components/Empty/EmptySlots.tsx` | `apps/editor/src/components/EmptySlots.tsx` | 无修改 |
| `src/packages/Functional/Tabs/TabSetting.tsx` | `apps/editor/src/components/TabSetting.tsx` | **迁入**, 更新 import |
| — (新建) | `apps/editor/src/components/EditorFreeRender.tsx` | **新建**: 增强版 FreeRender |
| `src/utils/util.ts` → checkComponentType, getBoundingClientRect | `apps/editor/src/utils/editor.ts` | 提取 |
| `src/assets/styles/splitpanes.scss` | `apps/editor/src/assets/splitpanes.scss` | 只有 editor 需要 |
| `src/mock/pageData.ts` | `apps/editor/src/mock/pageData.ts` | 编辑器的 mock 数据 |

### 源码 → apps/renderer

| 源路径 | 目标路径 | 备注 |
|--------|---------|------|
| — (新建) | `apps/renderer/src/main.ts` | 最小化入口 |
| — (新建) | `apps/renderer/src/App.tsx` | RouterView + KeepAlive |
| `src/router/modules/routes.ts` | `apps/renderer/src/router/modules/routes.ts` | /home, /demo |
| `src/views/home/index.tsx` | `apps/renderer/src/views/home/index.tsx` | 更新 import |
| `src/views/demo/index.tsx` | `apps/renderer/src/views/demo/index.tsx` | 更新 import |
| `src/mock/pageData.ts` | `apps/renderer/src/mock/pageData.ts` | 渲染器的 mock 数据 |

### 源码 → apps/admin

| 目标路径 | 备注 |
|---------|------|
| `apps/admin/src/main.ts` | **新建** |
| `apps/admin/src/App.tsx` | **新建** |
| `apps/admin/src/router/` | **新建**: /admin/pages, /admin/templates |
| `apps/admin/src/layout/` | **新建**: Sidebar + Header |
| `apps/admin/src/views/pages/` | **新建**: 页面 CRUD |
| `apps/admin/src/api/page.ts` | **新建**: 页面管理 API |
| `src/api/user.ts` → 参考 | admin 的 API 模式参考 |

## 各 app 的 main.ts 启动差异

```ts
// ===== apps/editor/src/main.ts =====
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App'
import router from './router'
import 'normalize.css'
import '@free-code/ui/src/styles/dark.scss'

const app = createApp(App)
app.use(createPinia()).use(router)
app.mount('#app')

// ===== apps/renderer/src/main.ts =====
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App'
import router from './router'
import 'normalize.css'

const app = createApp(App)
app.use(createPinia()).use(router)
app.mount('#app')
// 注意：renderer 不引入 dark.scss，也不需要

// ===== apps/admin/src/main.ts =====
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App'
import router from './router'
import 'normalize.css'
import '@free-code/ui/src/styles/index.scss'

const app = createApp(App)
app.use(createPinia()).use(router)
app.mount('#app')
```

## 关键技术决策

### 1. FreeRender 拆分方案

**问题**：`FreeRender/Render.tsx` 当前同时包含渲染逻辑和编辑器拖放逻辑（`vue3-dnd` + `editorStore`），渲染器不需要后者。

**方案**：
- `packages/components/src/FreeRender/Render.tsx` → **纯渲染版本**，移除 `useDrop`、`editorStore`、`EmptySlots`
- `apps/editor/src/components/EditorFreeRender.tsx` → **新建增强版本**，保留 vue3-dnd 拖放 + EmptySlots 占位
- 编辑器画布直接使用 `EditorFreeRender`，不再通过 `Page` 组件

### 2. TabSetting.tsx 处理

**问题**：`TabSetting.tsx` 位于 `packages/Functional/Tabs/` 但依赖 `editorStore`。

**方案**（简化为直接引用）：
- `TabSetting.tsx` 迁入 `apps/editor/src/components/`
- `Tabs/Schema.tsx` 迁入 `apps/editor/src/config/schemas/Tabs.ts`，直接 import TabSetting
- 不再需要 DI 注册表——Schema 和 TabSetting 都在同一个 app 中

### 3. Schema 配置文件归属

所有组件的 Schema（`.ts` 配置文件，定义 `attrs` 和默认 `config`）从 `packages/components` **移出**，迁入 `apps/editor/src/config/schemas/`：

| Schema 文件 | 编辑器中的位置 |
|------------|-------------|
| `Page/Schema.ts` | `config/schemas/Page.ts` |
| `Container/{Flex,Card,Div,Form,Grid}/Schema.ts` | `config/schemas/{Flex,Card,Div,Form,Grid}.ts` |
| `FormItems/{Input,InputNumber,Select,DatePicker}/Schema.tsx` | `config/schemas/{Input,InputNumber,Select,DatePicker}.ts` |
| `Functional/{Tabs,Tab}/Schema.tsx` | `config/schemas/{Tabs,Tab}.ts` |
| `Scene/SearchForm/Schema.tsx` | `config/schemas/SearchForm.ts` |
| — (新建) | `config/schemas/index.ts` — Schema 注册表 |

**原因**：Schema 只有编辑器需要（属性面板配置 + 拖拽时获取默认值），npm 发布包只包含运行时渲染器。

**影响**：编辑器中的 `DragElementItem` 和 `PropsConfig` 不再需要通过 `* as Components` 动态查找 Config，改为直接从 `config/schemas` 导入注册表。

### 3. utils 拆分

| 去 @free-code/utils (共享) | 去 apps/editor (编辑器专用) |
|---|---|
| `style/*`（cs 对象全家桶） | `checkComponentType`（依赖 config/components） |
| `createId` | `getBoundingClientRect` |
| `parseStyle` | |
| `color.ts`（**修复后**：不再调用 MessageWarning） | |
| `axios.ts` | |

### 4. color.ts 耦合修复

`hexToRgb` 等函数移除对 `MessageWarning` UI 的调用，改为返回 `null` 或 throw Error，由调用方决定如何提示用户。

### 5. 组件拆分

| @free-code/ui (共享) | apps/editor (编辑器专用) |
|---|---|
| Button, Tabs, Message, Empty, CodeEditor/*, Themes/*, Form/InputUnit, Form/RadioButtonImage | EmptySlots（拖拽占位提示）、TabSetting |

### 6. Vite 配置差异化

- **admin**：轻量（vue, jsx, element-plus），无 dnd/monaco/splitpanes
- **editor**：全插件（vue, jsx, element-plus, monaco, visualizer）
- **renderer**：最小插件（vue, jsx），不含 dnd/monaco/splitpanes，更小的构建体积

## Migration Steps

### Phase 1: 基础搭建
1. 确保 pnpm 已安装，根目录创建 `pnpm-workspace.yaml`
2. 创建 `turbo.json`（含 build/dev/lint/typecheck pipeline）
3. 创建 `tsconfig.base.json` 共享 TS 配置（target ES2020, strict, paths 由各 package 自行扩展）
4. 创建目录骨架：`apps/{admin,editor,renderer,component-playground}/`、`packages/{types,utils,store,ui,components}/`
5. 将原 `package.json` 的 devDependencies（eslint, prettier, typescript, husky, commitlint 等）提升到根 package.json

### Phase 2: 提取共享包（按依赖顺序逐个创建，每个包需要独立的 tsconfig.json）
1. `packages/types` — 复制 `src/packages/types/index.ts`，创建 tsconfig.json (extends base)
2. `packages/utils` — 复制 `style/*`，从 `util.ts` 提取 `createId.ts` + `parseStyle.ts`，复制 `axios.ts`，复制 `color.ts` **并移除 MessageWarning 调用**
3. `packages/ui` — 复制除 EmptySlots 外的所有 `components/*`，复制 `assets/styles/element/*.scss` 到 `src/styles/`，更新所有 import 路径
4. `packages/store` — 复制 stores，**修改 index.ts 移除 createPinia()**，更新 import 路径

### Phase 3: 提取组件库（纯运行时）
1. `packages/components` — 复制所有 `.tsx` 渲染器文件（不含 Schema），更新所有 import 路径
2. 重构 `FreeRender` 为纯渲染版本（移除 useEditorStore/useDrop/EmptySlots）
3. `packages/components/src/index.ts` 只 re-export 渲染器组件
4. 所有 Schema 文件不进入 packages/components，将在 Phase 4 迁入 editor

### Phase 4: 迁移 apps
1. `apps/admin` — 新建管理后台，含页面列表/模板管理/设置
2. `apps/editor` — 复制剩余文件，创建 `EditorFreeRender.tsx`、`customRenderers.ts`
3. `apps/renderer` — 新建最小化 app，使用纯 `Page` + `FreeRender`
4. `apps/component-playground` — 新建组件开发环境，导入 `@free-code/components` 并为每个组件编写 demo 页面
5. 验证四个 app 均可独立 `pnpm dev`

### Phase 5: npm 发布配置
1. 配置 `packages/components/package.json` 的 `publishConfig`、`main`/`module`/`types` 字段
2. 添加 `packages/components` 的构建脚本（打包为 ESM + CJS + 类型声明）
3. 本地测试：`pnpm pack` 验证打包内容
4. 首次发布：`pnpm publish --access public`

### Phase 6: 清理
1. 删除旧 `src/` 目录
2. 根 `package.json` 添加 turbo scripts
3. ESLint/Prettier/Husky 保持根目录共享

## turbo.json Pipeline

```json
{
  "$schema": "https://turbo.build/schema.json",
  "pipeline": {
    "build":       { "dependsOn": ["^build"], "outputs": ["dist/**"] },
    "dev":         { "cache": false, "persistent": true },
    "lint":        { "dependsOn": ["^build"] },
    "typecheck":   { "dependsOn": ["^build"] },
    "clean":       { "cache": false }
  }
}
```

构建顺序（`^build` 自动保证）：
1. `types` → 2. `utils` → 3. `ui` + `store` → 4. `components` → 5. `admin` + `editor` + `renderer` + `playground` (并行)

## 验证方式

1. `pnpm install` 在根目录安装所有依赖（workspace 协议自动链接本地包）
2. `turbo run typecheck` 确认全部类型检查通过
3. `turbo run dev --filter=editor` 启动编辑器（端口 9538），确认拖拽搭建、属性编辑、样式配置正常
4. `turbo run dev --filter=admin` 启动管理后台（端口 9539），确认页面 CRUD 正常
5. `turbo run dev --filter=renderer` 启动渲染器（端口 9540），确认页面正常渲染，无拖拽行为
6. `turbo run dev --filter=component-playground` 启动组件调试环境，确认各组件独立渲染
7. `turbo run build` 确认全部构建成功
8. `cd packages/components && pnpm pack` 验证 npm 包内容正确
