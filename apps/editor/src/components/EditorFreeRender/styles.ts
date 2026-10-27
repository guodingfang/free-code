import type { ComponentSlotDef } from '@free-code/types';

/** 拖入区尺寸：随插槽声明的 virtual __dropZone__ 配置与当前是否已有子元素变化 */
export function dropZoneStyle(configSlots: ComponentSlotDef[], isCompact: boolean = false): Record<string, any> {
  const dropZone = configSlots.find((slot) => slot.virtual && slot.name === '__dropZone__');
  const minHeight = dropZone?.props?.minHeight || '56px';
  const maxHeight = dropZone?.props?.maxHeight || '200px';
  const isInline = dropZone?.props?.display === 'inline';
  return {
    display: isInline ? 'inline-flex' : 'block',
    flex: 1,
    height: dropZone?.props?.height || (isCompact || isInline ? minHeight : maxHeight),
    maxHeight: '100%',
  };
}
