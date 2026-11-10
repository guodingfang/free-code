import type { CSSProperties } from 'vue';

/**
 * 样式面板给该方向定了尺寸才撑满；auto / 空值表示跟随内容。
 */
export const hasFixedSize = (value: CSSProperties[keyof CSSProperties]): boolean => {
  if (value === undefined || value === null) return false;
  const text = String(value).trim();
  return text !== '' && text !== 'auto';
};

/**
 * 盒子被指定宽 / 高时内部控件要跟着撑满，否则面板里的宽高看起来没反应。
 */
export const containerFillStyle = (style?: CSSProperties): CSSProperties => {
  const fill: CSSProperties = {};
  if (hasFixedSize(style?.width)) fill.width = '100%';
  if (hasFixedSize(style?.height)) fill.height = '100%';
  return fill;
};
