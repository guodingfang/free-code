import type { CSSProperties } from 'vue';

export const BACKGROUND_FILL_OPTIONS = [
  { label: '覆盖整个区域', value: 'cover' },
  { label: '完整显示', value: 'contain' },
  { label: '拉伸', value: 'fill' },
  { label: '原始尺寸', value: 'auto' },
];

/** 从 `backgroundImage`（material 写入的是 url("...")）里取出图片地址；渐变等非 url 值返回空串 */
export function extractBackgroundImageUrl(value: unknown): string {
  const text = typeof value === 'string' ? value : '';
  const match = text.match(/url\(\s*(['"]?)(.*?)\1\s*\)/i);
  return match?.[2]?.trim() || '';
}

export function buildBackgroundImageValue(url: string): string {
  const escaped = url.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  return `url("${escaped}")`;
}

/**
 * 选择物料作为背景：写背景图并清掉背景色（需求是「不使用颜色、改用物料图片」）。
 * 尺寸只在未设置时补默认值，保住用户已选的填充方式。
 */
export function setBackgroundImageUrl(style: CSSProperties, url: string): void {
  style.backgroundImage = buildBackgroundImageValue(url);
  if (!style.backgroundSize) style.backgroundSize = 'cover';
  if (!style.backgroundPosition) style.backgroundPosition = 'center';
  if (!style.backgroundRepeat) style.backgroundRepeat = 'no-repeat';
}

/** 从物料库选背景图会替换掉背景色；手填地址只写图片，不动已选的颜色 */
export function applyBackgroundImage(style: CSSProperties, url: string): void {
  setBackgroundImageUrl(style, url);
  delete style.backgroundColor;
}

export function clearBackgroundImage(style: CSSProperties): void {
  delete style.backgroundImage;
  delete style.backgroundSize;
  delete style.backgroundPosition;
  delete style.backgroundRepeat;
}
