# DropZoneSlot 显示模式配置方案

## 背景

当前 `EmptySlots` 组件统一以**块级（block）** 方式展示，占满容器宽度。但不同组件的布局方式不同：

- **SearchForm** 使用 `<ElForm inline>`，子组件水平排列，空插槽占位区应该**行内展示**，与查询/重置按钮排在同一行
- **Card / Flex / Grid** 子组件堆叠排列，空插槽占位区应**块级展示**（当前默认行为）

## 改动概览

两件事一起做：

1. **`EmptySlots` → `DropZoneSlot` 重命名**：语义更准确，表达"拖入热区"
2. **`slots` 条目新增 `virtual` + `display` 字段**：不改现有逻辑，只追加属性

---

## 1. 类型扩展（`packages/types/src/index.ts`）

在 `ComponentSlotDef` 末尾**追加**两个可选字段：

```ts
export interface ComponentSlotDef {
  name: string;
  label: string;
  placeholder?: string;
  required?: boolean;
  allowedTypes?: string[];
  // ===== 新增 =====
  /** 是否为虚拟条目（非真实 Vue 插槽），仅用于配置 DropZoneSlot 展示。默认 false */
  virtual?: boolean;
  /** DropZoneSlot 展示模式。block 占满宽度（默认），inline 行内展示 */
  display?: 'block' | 'inline';
}
```

---

## 2. Schema 配置示例（`SearchForm/Schema.ts`）

```ts
export default {
  attrs: [...],
  config: {...},
  events: [...],
  slots: [
    {
      name: '__dropZone__',
      label: '表单项',
      placeholder: '拖入表单项到SearchForm',
      virtual: true,     // 非真实插槽，仅用于 DropZoneSlot 配置
      display: 'inline',  // 行内展示
    },
  ],
};
```

- `virtual: false` 或不写 → 真实 Vue 插槽，EditorFreeRender 为其创建 drop ref、渲染子组件（现有行为不变）
- `virtual: true` → 虚拟条目，EditorFreeRender 过滤掉，仅提取 `display` 等配置

---

## 3. EditorFreeRender 读取逻辑

```tsx
// ===== supportedSlots：过滤掉 virtual 条目 =====
const supportedSlots = computed((): ComponentSlotDef[] => {
  const configSlots: ComponentSlotDef[] = ComponentConfig?.slots || [];
  return [
    { name: 'default', label: '内容', required: true },
    ...configSlots.filter((s) => !s.virtual), // ← 只保留真实插槽
  ];
});

// ===== 提取 DropZoneSlot 配置 =====
const virtualSlots = computed(() => {
  const slots: ComponentSlotDef[] = ComponentConfig?.slots || [];
  return slots.filter((s) => s.virtual);
});

const getDropZoneDisplay = () => virtualSlots.value.find((c) => c.name === '__dropZone__')?.display || 'block';
```

然后在 `buildSlots()` 中：

```tsx
// default 插槽
<DropZoneSlot
  display={getDropZoneDisplay()}
  placeholder={...}
  ...
/>

// 命名插槽
<DropZoneSlot
  display={getDropZoneDisplay()}
  placeholder={...}
  ...
/>
```

---

## 4. DropZoneSlot 组件样式

在现有样式基础上，新增 `display` prop 控制模式：

| 属性        | block（默认）                     | inline        |
| ----------- | --------------------------------- | ------------- |
| `display`   | `flex`                            | `inline-flex` |
| `flex`      | `1`                               | —             |
| `width`     | `100%`                            | `auto`        |
| `minWidth`  | —                                 | `180px`       |
| `minHeight` | compact: `56px` / normal: `200px` | `40px`        |
| `padding`   | —                                 | `0 20px`      |

边框、斜线条纹背景、悬停高亮等样式保持不变。

---

## 5. 文件重命名

| 旧文件                                      | 新文件                                        |
| ------------------------------------------- | --------------------------------------------- |
| `apps/editor/src/components/EmptySlots.tsx` | `apps/editor/src/components/DropZoneSlot.tsx` |

EditorFreeRender.tsx 中 `import EmptySlots` → `import DropZoneSlot`。

---

## 修改清单

| 文件                                                 | 改动                                            |
| ---------------------------------------------------- | ----------------------------------------------- |
| `packages/types/src/index.ts`                        | `ComponentSlotDef` 追加 `virtual?` + `display?` |
| `apps/editor/src/components/DropZoneSlot.tsx`        | **新建**（EmptySlots 改名 + `display` prop）    |
| `apps/editor/src/components/EmptySlots.tsx`          | **删除**                                        |
| `apps/editor/src/components/EditorFreeRender.tsx`    | import 改名，filter `!s.virtual`，传 `display`  |
| `packages/components/src/Scene/SearchForm/Schema.ts` | slots 加 `virtual + display` 条目               |

---

## 设计优势

- **零破坏**：现有所有 Schema 的 slots 条目无需改动，`virtual` 默认 false
- **可扩展**：任何组件的任何插槽都能独立配置 DropZoneSlot 展示模式
- **语义清晰**：`virtual` 直观表达"非真实插槽，仅配置用"
