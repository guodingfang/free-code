# Renderer 渲染引擎设计文档

## 1. 定位

Renderer 是平台的**只读渲染引擎**，与 Editor 的画布渲染互补：

| | Editor (EditorFreeRender) | Renderer |
|---|---|---|
| 用途 | 可视化编辑、拖拽、选中 | 纯展示、预览、对外嵌入 |
| 交互 | vue3-dnd 拖拽、选中高亮、右键菜单 | 无编辑器交互 |
| 数据 | 编辑时实时修改 | 静态配置 + API 动态数据 |
| 依赖 | 完整的 editor store / 面板 | 仅 pageStore 快照 |
| 打包 | 编辑器 bundle | 可独立发布为轻量 SDK |

## 2. 架构

```
┌─ 输入 ────────────────────┐
│  pageConfig (JSON)         │  ← pageStore.$state 快照
│  externalParams (optional) │  ← 外部传入的参数
└──────────┬────────────────┘
           ↓
┌─ Renderer 引擎 ────────────┐
│                            │
│  1. 解析 pageConfig         │
│  2. 注册全局 API 列表        │
│  3. 遍历 elements 树        │
│  4. 对每个组件:              │
│     a. 检查 config.api →    │
│        有: useApiData 拉取  │
│        无: 用 config.props  │
│     b. 合并 static + api    │
│     c. 渲染 Component[type] │
│  5. API 数据变化 → 自动重渲染│
│                            │
└──────────┬────────────────┘
           ↓
┌─ 输出 ─────────────────────┐
│  Vue 组件树 (纯展示)         │
│  无编辑标记 (data-id等可选)  │
└────────────────────────────┘
```

## 3. 核心模块

### 3.1 RendererRoot

入口组件，接收 pageConfig，驱动整棵渲染树：

```tsx
// packages/renderer/src/RendererRoot.tsx
props: {
  pageConfig: PageConfig,        // 页面完整配置 (elements + elementsMap + apis)
  params?: Record<string, any>,  // 外部传入参数（会合并到 API params 中）
  theme?: 'light' | 'dark',      // 主题
}
```

### 3.2 RenderElement

递归渲染单个元素节点，处理 API 数据绑定：

```tsx
// packages/renderer/src/RenderElement.tsx
props: {
  element: ComItemType,           // elements 树节点
  elementMap: ComponentType,      // elementsMap 中完整数据
  apis: Record<string, ApiDefinition>,  // 全局 API 列表
  externalParams: Record<string, any>,
}

setup(props) {
  const Component = Components[props.element.type]
  const { config } = props.elementMap
  const apiConfig = config.api

  // ----- API 数据流 -----
  const apiData = ref(null)
  const loading = ref(false)

  if (apiConfig?.sourceId) {
    const apiDef = props.apis[apiConfig.sourceId]
    const { data, loading: l } = useApiData(apiDef)
    loading = l
    watch(data, (val) => {
      if (val && apiConfig.mapping) {
        apiData.value = applyMapping(config.props, val, apiConfig.mapping)
      }
    })
  }

  // ----- 最终 props -----
  const finalProps = computed(() =>
    apiData.value || config.props   // api 数据优先, 兜底静态配置
  )

  // ----- 子元素递归 -----
  const children = element.elements?.length
    ? element.elements.map(child => h(RenderElement, { element: child, ... }))
    : null

  return () => h(Component, {
    ...finalProps.value,
    config: { ...config, props: finalProps.value },
  }, { default: () => children })
}
```

### 3.3 useApiData (复用 plugins/api)

与 API 方案文档中的 composable 一致，Renderer 直接引用 `@free-code/plugins/api/useApiData`。

## 4. 组件分类与数据需求

参考 `apps/editor/src/config/components.ts`，按数据需求分类：

### 4.1 纯展示组件（不需要 API）

| 组件 | 数据来源 |
|------|---------|
| Title, Text, Link, Image | `config.props` 静态文本/链接 |
| Button | `config.props` 文本 |
| Divider | `config.props` 方向/样式 |
| Space | 仅布局 |
| Div, Card, Flex, Grid | 仅容器，子组件递归 |

### 4.2 表单组件（可选 API 填充默认值）

| 组件 | 静态数据 | API 可填充 |
|------|---------|-----------|
| Input, TextArea | placeholder / value | 默认值 |
| InputNumber | min/max/value | 默认值 |
| Select, Radio, CheckBox | options | options 列表 + 默认值 |
| DatePicker, TimePicker | format | 默认值 |
| Switch | — | 默认开关状态 |
| Slider | min/max | 默认值 |
| Cascader, TreeSelect | options | options 列表 |
| Upload | action | — |

### 4.3 数据驱动组件（核心需要 API）

| 组件 | 关键数据字段 | API 映射目标 |
|------|------------|-------------|
| **ChartPro** | `grids[].series[].data`, `xAxis`, `unit` | 多网格系列数据 |
| **PieChart** | `data: [{name, value}]` | 饼图数据 |
| **LineChart** | `series[].data`, `xAxis` | 折线系列 + X 轴 |
| **ColumnChart** | `series[].data`, `xAxis` | 柱状系列 + X 轴 |
| **BarChart** | `series[].data`, `yAxis` | 条形系列 + Y 轴 |
| **TinyLine** | `data: [number]` | 数值数组 |
| **TinyColumn** | `data: [number]` | 数值数组 |
| **Progress** | `percentage` | 百分比值 |
| **RingProgress** | `percentage` | 百分比值 |
| **TablePro** | `columns`, `rows`, `total` | 列定义 + 行数据 |
| **Tabs** | `items: [{label, name}]` | 标签列表 |
| **SearchForm** | — | 查询参数传递 |

## 5. 打包与发布

```
packages/renderer/
  package.json              — @free-code/renderer
  src/
    RendererRoot.tsx         — 入口组件
    RenderElement.tsx        — 单元素递归渲染 + API 绑定
    index.ts                 — export { RendererRoot }
  peerDependencies:
    vue
    @free-code/components    — 所有组件
    @free-code/plugins       — useApiData, useECharts
```

**使用方式**：

```tsx
// 外部应用
import { RendererRoot } from '@free-code/renderer'

<RendererRoot
  :pageConfig="pageData"
  :params="{ userId: '123' }"
  theme="light"
/>
```

## 6. 与 Editor 的复用

```
packages/components/src/
  FreeRender/Render.tsx      ← Editor 用 (递归渲染 + v-slots)
  (不含 API 绑定)

packages/renderer/src/
  RenderElement.tsx           ← Renderer 用 (递归渲染 + API 绑定)
  (复用同一套 Components)
```

两个渲染器都使用 `@free-code/components` 的同一套组件（Input, ChartPro 等），区别在于 Renderer 额外处理 API 数据流。
