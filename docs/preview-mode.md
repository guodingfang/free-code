# 预览模式方案

## 背景

编辑器当前始终处于"编辑模式"，画布中展示 DropZoneSlot 拖入热区，组件可被拖拽移动。用户希望增加一个**预览模式**，切换后：

- 隐藏所有 DropZoneSlot 拖入区
- 禁止拖入新组件
- 禁止拖拽移动已有组件

用于预览页面最终效果。

---

## 方案

### 1. editorStore 新增 `isPreview` 状态

**文件**：`packages/store/src/modules/editor.ts`

状态：

```ts
state: {
  isPreview: false,  // 新增
  // ...
}
```

操作：

```ts
actions: {
  togglePreview() {
    this.isPreview = !this.isPreview;
  },
}
```

### 2. ToolBar 新增预览按钮

**文件**：`apps/editor/src/views/editor/components/Editor/components/ToolBar.tsx`

- 引入 `View` 图标（`@element-plus/icons-vue`）
- 在右侧区域（全屏按钮旁）增加预览切换按钮
- 直接从 `useEditorStore()` 读取 `isPreview` + 调用 `togglePreview()`
- 按钮样式：预览模式下高亮（如 primary 色），非预览模式下普通

```tsx
import { View } from '@element-plus/icons-vue';
import { useEditorStore } from '@free-code/store';

// setup 中
const editorStore = useEditorStore();

// 渲染
<ElButton
  link
  size="small"
  type={editorStore.isPreview ? 'primary' : 'default'}
  onClick={() => editorStore.togglePreview()}
>
  <ElIcon size="16"><View /></ElIcon>
</ElButton>
```

### 3. EditorFreeRender 响应预览模式

**文件**：`apps/editor/src/components/EditorFreeRender.tsx`

#### 3.1 隐藏 DropZoneSlot

在 `buildSlots()` 中，用 `editorStore.isPreview` 包裹 DropZoneSlot 和 trailing 外层 div：

```tsx
const editorStore = useEditorStore();

// default 插槽
slotVNodes['default'] = () => (
  <>
    {defaultElements.map(...)}
    {!editorStore.isPreview && (
      <div ref={trailingDrop} style={slotDropZoneStyle}>
        <DropZoneSlot ... />
      </div>
    )}
  </>
);

// 命名插槽同理
```

#### 3.2 禁止拖入

在 `useDrop` 的 spec 中增加 `canDrop` 回调：

```tsx
const [state, drop] = useDrop(() => ({
  accept: 'box',
  canDrop: () => !editorStore.isPreview,  // ← 新增
  drop: (item, monitor) => { ... },
  collect: (monitor) => ({ ... }),
}));
```

trailing drop ref 同理。

---

## 修改清单

| # | 文件 | 改动 |
|---|---|---|
| 1 | `packages/store/src/modules/editor.ts` | state 加 `isPreview`，actions 加 `togglePreview()` |
| 2 | `apps/editor/src/views/editor/components/Editor/components/ToolBar.tsx` | 加预览按钮，读/写 `editorStore.isPreview` |
| 3 | `apps/editor/src/components/EditorFreeRender.tsx` | 条件隐藏 DropZoneSlot；useDrop 加 `canDrop` |

---

## 验证

1. `yarn dev` 启动编辑器
2. 工具栏出现预览按钮（View 图标）
3. 点击进入预览模式：DropZoneSlot 消失、无法拖入新组件
4. 再次点击退出预览：DropZoneSlot 恢复、拖入恢复正常
