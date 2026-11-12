import type { AiEvalApi } from '@/api';

/** 0–1 比值转百分数，保留一位小数；非法值落 0 */
export function toPercent(rate: number): number {
  const value = Number(rate);
  return Number.isFinite(value) ? Math.round(value * 1000) / 10 : 0;
}

/** 漂移分固定三位小数 */
export function formatScore(score: number): string {
  const value = Number(score);
  return Number.isFinite(value) ? value.toFixed(3) : '—';
}

/** X 轴标签：`11-11 run3`；格式对不上时原样显示 runId，不猜后端写法 */
export function toRunLabel(point: AiEvalApi.DriftTrendPoint): string {
  const date = String(point.generatedAt ?? '').slice(5, 10);
  const run =
    String(point.runId ?? '')
      .split('-')
      .pop() ?? '';
  return date && run ? `${date} ${run}` : point.runId;
}
