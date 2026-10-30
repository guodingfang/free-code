import type { ComponentSlotDef } from '@free-code/types';

/**
 * 拖入区尺寸：无论行内还是块级、空还是有内容，都用「最小高度」而不是写死高度。
 *
 * - 行内插槽（Grid 等 schema 声明 `display: inline`）过去按 `height: 100%` 撑，
 *   在网格单元里会被拉成一整块很高的区域；现在统一给最小高度，行内 / 块级观感一致。
 * - 插槽已有内容时收成 44px 追加条，但仍然是同一套虚线框 + 图标块，不会被读成「一个按钮」。
 */
const FILLED_MIN_HEIGHT = '44px';
const DEFAULT_MIN_HEIGHT = '64px';

export function dropZoneStyle(configSlots: ComponentSlotDef[], hasChildren: boolean = false): Record<string, any> {
  const dropZone = configSlots.find((slot) => slot.virtual && slot.name === '__dropZone__');
  const isInline = dropZone?.props?.display === 'inline';
  const declaredMinHeight = dropZone?.props?.minHeight || DEFAULT_MIN_HEIGHT;

  return {
    display: isInline ? 'inline-flex' : 'block',
    flex: 1,
    minWidth: 0,
    height: 'auto',
    minHeight: hasChildren ? FILLED_MIN_HEIGHT : declaredMinHeight,
    maxHeight: '100%',
  };
}
