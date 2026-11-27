/** 0–1 比值转百分数，保留一位小数；非法值落 0 */
export function toPercent(rate: number): number {
  const value = Number(rate);
  return Number.isFinite(value) ? Math.round(value * 1000) / 10 : 0;
}

/** 固定三位小数：告警数 / 自修轮数这类小数值 */
export function formatScore(score: number): string {
  const value = Number(score);
  return Number.isFinite(value) ? value.toFixed(3) : '—';
}

/** 趋势图标签：见 `runLabel.ts`（纯模块，不依赖 `@/api`，便于单测） */
export { isSameRunDay, toRunLabel } from './runLabel';
