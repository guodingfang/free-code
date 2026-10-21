import { isEffectTokenKey, type EffectTokenKey } from '@free-code/types';
import type { ResolvedEffectConfig } from './types';

/** 把元素级 token 覆盖写到效果层自身，避免污染宿主内联样式 */
export function applyTokenOverrides(layer: HTMLElement, config: ResolvedEffectConfig): void {
  Object.entries(config.tokens || {}).forEach(([key, value]) => {
    if (!value || !isEffectTokenKey(key)) return;
    layer.style.setProperty(key, value);
  });
}

export function clearTokenOverrides(layer: HTMLElement, config: ResolvedEffectConfig): void {
  Object.keys(config.tokens || {}).forEach((key) => {
    if (!isEffectTokenKey(key)) return;
    layer.style.removeProperty(key);
  });
}

/**
 * 读取效果 token：元素覆盖 > 继承的样式集/基础默认值 > 预设兜底。
 * 读取对象是效果层：它继承了宿主上的 CSS 变量，同时承载元素级覆盖。
 */
export function readEffectToken(
  layer: HTMLElement,
  key: EffectTokenKey,
  config: ResolvedEffectConfig,
  fallback: string,
): string {
  const override = config.tokens?.[key];
  if (override) return override;
  const computed = getComputedStyle(layer).getPropertyValue(key).trim();
  return computed || fallback;
}

/** 数值型 token 解析（不透明度、扩散倍数等） */
export function readEffectNumber(
  layer: HTMLElement,
  key: EffectTokenKey,
  config: ResolvedEffectConfig,
  fallback: number,
): number {
  const parsed = Number.parseFloat(readEffectToken(layer, key, config, String(fallback)));
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
}
