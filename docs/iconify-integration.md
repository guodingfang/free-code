# Iconify + Lucide 集成方案

## 目标

在 `packages` 中新建 `icons` 子包，提供统一的图标渲染能力，支持三种来源：

1. **Iconify** — 动态图标名解析（`"mdi:home"`、`"ep:edit"`）
2. **Lucide** — 静态图标组件（`import { Home } from '@free-code/icons'`）
3. **Element Plus Icons** — 向后兼容（保留现有的 `@element-plus/icons-vue`）

## 架构

```
packages/icons/
├── package.json
├── tsconfig.json
├── src/
│   ├── index.ts              # 统一导出
│   ├── RenderIcon.tsx         # 统一图标渲染组件
│   ├── IconifyIcon.vue        # Iconify 动态图标（SFC）
│   └── utils.ts              # isIconifyName 工具函数
```

```
@free-code/icons
├── RenderIcon          # 组件：接收 icon prop，自动识别类型渲染
├── isIconifyName()     # 工具：判断字符串是否为 Iconify 名称
└── (re-export lucide)  # 重导出 lucide-vue-next 图标
```

## 依赖

| 包 | 用途 |
|---|---|
| `@iconify/vue` | `<Icon icon="mdi:home" />` 动态图标 |
| `lucide-vue-next` | Vue 3 版 Lucide 图标组件库 |

不需要 `unplugin-icons`（无需构建时编译和静态迁移）。

## RenderIcon 组件设计

```tsx
import { defineComponent, h, PropType } from 'vue';
import { Icon } from '@iconify/vue';
import { ElIcon } from 'element-plus';
import { isIconifyName } from './utils';

/**
 * 统一图标渲染，支持三种输入：
 * - Iconify 名称字符串  "mdi:home" → <Icon icon="mdi:home" />
 * - Lucide 组件         <Home />   → h(Home)
 * - Element Plus 组件   <Edit />   → h(Edit)
 */
export const RenderIcon = defineComponent({
  props: {
    icon: {
      type: [String, Object, Function] as PropType<string | any>,
      required: true,
    },
    size: {
      type: [String, Number],
      default: '1em',
    },
  },
  setup(props) {
    return () => (
      <ElIcon size={props.size}>
        {isIconifyName(props.icon) ? <Icon icon={props.icon} /> : h(props.icon)}
      </ElIcon>
    );
  },
});
```

## 使用方式

### 方式一：Iconify 名称字符串（组件配置、动态场景）

```tsx
// 适用于配置驱动场景，icon 是字符串
<RenderIcon icon="mdi:home" size={16} />
<RenderIcon icon="lucide:settings" />   // Lucide 图标也可通过 Iconify 访问
```

### 方式二：Lucide 静态导入（代码中固定图标）

```tsx
import { Home, Settings } from '@free-code/icons';  // 实际从 lucide-vue-next 重导出

<RenderIcon icon={Home} size={16} />
```

### 方式三：Element Plus 图标（现有代码不变）

```tsx
import { Edit, Delete } from '@element-plus/icons-vue';

<RenderIcon icon={Edit} size={16} />  // 与之前 h(Edit) 效果一致
```

## 实施步骤

### 第一步：创建 `packages/icons` 包

**1.1 `packages/icons/package.json`**

```json
{
  "name": "@free-code/icons",
  "version": "0.0.1",
  "type": "module",
  "main": "./src/index.ts",
  "dependencies": {
    "@iconify/vue": "catalog:",
    "lucide-vue-next": "catalog:"
  }
}
```

**1.2 `packages/icons/tsconfig.json`**
（继承 tsconfig.base.json，包含 src/**）

**1.3 更新 workspace catalog** (`pnpm-workspace.yaml`)

```yaml
catalog:
  '@iconify/vue': ^4.2.0
  'lucide-vue-next': ^0.460.0
```

### 第二步：实现核心代码

**2.1 `packages/icons/src/utils.ts`**

```ts
/** 判断字符串是否为 Iconify 图标名（如 "mdi:home"、"ep:edit"） */
export function isIconifyName(val: unknown): val is string {
  return typeof val === 'string' && val.includes(':');
}
```

**2.2 `packages/icons/src/RenderIcon.tsx`**

统一渲染组件（见上方设计）。

**2.3 `packages/icons/src/index.ts`**

```ts
// 组件
export { RenderIcon } from './RenderIcon';

// 工具函数
export { isIconifyName } from './utils';

// 重导出 lucide 图标，外部可直接 from '@free-code/icons' 使用
export * from 'lucide-vue-next';
```

### 第三步：各包添加依赖

需要渲染图标的包在 `package.json` 中添加 `@free-code/icons`：

| 包 | 说明 |
|---|---|
| `packages/ui` | Tabs / RadioButtonImage 用 RenderIcon |
| `apps/editor` | 组件面板、ToolBar、Tool 等 |

### 第四步：更新 Tabs 和 RadioButtonImage

```tsx
import { RenderIcon } from '@free-code/icons';

// Tabs.tsx — 替换 h(item.icon)
label: () => (item.icon ? <RenderIcon icon={item.icon} size={16} /> : item.label),

// RadioButtonImage.tsx — 同上
default: () => <RenderIcon icon={item.icon} size={14} />,
```

类型：`icon?: string | Component`

### 第五步：组件面板接入图标

**5.1 创建图标映射** (`apps/editor/src/config/iconMap.ts`)

使用 Lucide 图标名（通过 Iconify `lucide:` 前缀访问），参考 [Iconify Lucide](https://icon-sets.iconify.design/lucide/)：

```ts
import type { Component } from 'vue';
// 也可直接 import { Search, Edit, ... } from '@free-code/icons' 做静态映射

/** 组件类型 → 图标（支持 Iconify 字符串或 Lucide 组件） */
export const componentIconMap: Record<string, string> = {
  SearchForm: 'lucide:search',
  TablePro: 'lucide:table',
  ChartPro: 'lucide:chart-no-axes-combined',
  Card: 'lucide:square',
  Form: 'lucide:list',
  Flex: 'lucide:columns-2',
  Grid: 'lucide:layout-grid',
  Input: 'lucide:pencil',
  InputNumber: 'lucide:hash',
  Select: 'lucide:chevron-down',
  DatePicker: 'lucide:calendar',
  Switch: 'lucide:toggle-left',
  Button: 'lucide:rectangle-ellipsis',
  Image: 'lucide:image',
  Text: 'lucide:type',
  Tabs: 'lucide:folder',
  // ... 按需补充
};
```

**5.2 更新组件配置** (`apps/editor/src/config/components.ts`)

```ts
import { componentIconMap } from './iconMap';

{ icon: componentIconMap.Input ?? '', name: '文本框', type: 'Input' },
```

**5.3 拖拽项渲染图标** (`DragElementItem.tsx`)

```tsx
import { RenderIcon } from '@free-code/icons';

<ElButton>
  {props.icon ? <RenderIcon icon={props.icon} size={14} /> : null}
  {props.name}
</ElButton>
```

## 涉及文件

### 新建

| 文件 | 说明 |
|---|---|
| `packages/icons/package.json` | 子包配置 |
| `packages/icons/tsconfig.json` | TS 配置 |
| `packages/icons/src/index.ts` | 统一导出 |
| `packages/icons/src/RenderIcon.tsx` | 统一图标渲染组件 |
| `packages/icons/src/utils.ts` | `isIconifyName` 工具 |
| `apps/editor/src/config/iconMap.ts` | 组件 → 图标映射 |

### 修改

| 文件 | 改动 |
|---|---|
| `pnpm-workspace.yaml` | 新增 catalog：`@iconify/vue`、`lucide-vue-next` |
| `packages/ui/package.json` | 新增 `@free-code/icons` 依赖 |
| `packages/ui/src/Tabs.tsx` | 使用 `RenderIcon`，更新类型 |
| `packages/ui/src/Form/RadioButtonImage.tsx` | 使用 `RenderIcon`，更新类型 |
| `apps/editor/package.json` | 新增 `@free-code/icons` 依赖 |
| `apps/editor/src/config/components.ts` | 填充 `icon` 字段 |
| `apps/editor/.../DragElementItem.tsx` | 接入图标渲染 |

### 不修改

- `@element-plus/icons-vue` 保留，现有所有 Element Plus 图标用法不变
- `unplugin-icons` 不安装（无构建时编译需求）
- `packages/components` / `apps/renderer` 无需改动

## 验证

1. `yarn dev` — 组件面板每个组件前显示 Lucide 图标
2. Tabs / RadioButtonImage 图标正常（支持图标名 + 组件引用）
3. 现有 Element Plus 图标不受影响
4. `yarn build` — 构建正常，图标包体积可控
