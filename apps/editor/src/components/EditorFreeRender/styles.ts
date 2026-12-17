import type { ComponentSlotDef } from '@free-code/types';

/**
 * 拖入区统一用最小高度而非写死高度；行内插槽不会被拉成大块，有内容时收成 44px 追加条。
 */
const FILLED_MIN_HEIGHT = '44px';
const DEFAULT_MIN_HEIGHT = '64px';

export function dropZoneStyle(configSlots: ComponentSlotDef[], hasChildren: boolean = false): Record<string, any> {
  const dropZone = configSlots.find((slot) => slot.virtual && slot.name === '__dropZone__');
  const isInline = dropZone?.props?.display === 'inline';
  const declaredMinHeight = dropZone?.props?.minHeight || DEFAULT_MIN_HEIGHT;

  return {
    display: isInline ? 'inline-flex' : 'block',
    /**
     * 只有**空插槽**才撑满（空容器要整块都能接拖拽）。
     * 已有内容时再 `flex: 1` 会把同位的前序节点挤到一边 —— flex 行容器里
     * 「导出按钮 + 追加占位」中的占位会吃掉整行，按钮就贴不到右边，
     * 用户在画布里看就是「右对齐没生效」。
     */
    flex: hasChildren ? '0 0 auto' : 1,
    /*
     * 不写 order：追加区必须留在内容之后，排到前面会让人以为「追加」是插到最前，
     * 也不再跟 flex 布局的右对齐抢位置。flex / grid 容器里追加区会撑开布局，
     * 这类已填充插槽的追加条改由 SlotDropZone 在拖拽时才显示（见其中隐藏逻辑）。
     */
    minWidth: 0,
    height: 'auto',
    minHeight: hasChildren ? FILLED_MIN_HEIGHT : declaredMinHeight,
    maxHeight: '100%',
  };
}
