import { CANVAS_KEEP_VISIBLE } from './constants';

export type AnchorPoint = { x: number; y: number };

export const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/** 缩放值统一保留两位小数，避免出现 0.30000000000000004 这类浮点尾巴 */
export const roundZoom = (value: number) => Math.round(value * 100) / 100;

export const clampAxis = (value: number, contentSize: number, stageSize: number) => {
  if (stageSize <= 0) return value;
  const visible = Math.min(CANVAS_KEEP_VISIBLE, contentSize);
  return clamp(value, visible - contentSize, stageSize - visible);
};

/**
 * Firefox 的 deltaMode 是行数而不是像素，按 16px/行换算。
 */
export const normalizeWheelDelta = (event: WheelEvent, value: number) => (event.deltaMode === 1 ? value * 16 : value);
