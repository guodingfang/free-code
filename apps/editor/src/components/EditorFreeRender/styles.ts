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
    flex: 1,
    minWidth: 0,
    height: 'auto',
    minHeight: hasChildren ? FILLED_MIN_HEIGHT : declaredMinHeight,
    maxHeight: '100%',
  };
}
