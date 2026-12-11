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
    /**
     * 有内容时把追加区排在**内容之前**（flex 的 order 只影响视觉顺序）。
     * DOM 里它仍在末尾（追加语义不变），但视觉上不再占住行尾，
     * 兄弟姐妹的「右对齐」才能真正贴到边上。
     *
     * **只对 block 插槽生效**：`inline` 是网格 / 行内布局（Grid、SearchForm 的格子），
     * 那些位置的追加区本身就是一格，提前会跑到第一个格子去。
     */
    order: hasChildren && !isInline ? -1 : 0,
    minWidth: 0,
    height: 'auto',
    minHeight: hasChildren ? FILLED_MIN_HEIGHT : declaredMinHeight,
    maxHeight: '100%',
  };
}
