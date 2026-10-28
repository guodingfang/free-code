import type { DashboardApi } from '@/api';
import { localDateKey } from '@/utils/time';

export interface TrendSummary {
  /** 区间内访问合计 */
  total: number;
  /** 日均（按查询窗口天数算，不是按返回的点数） */
  average: number;
  /** 单日峰值 */
  peak: number;
}

/**
 * 趋势序列的摘要：合计 / 日均 / 峰值。
 *
 * `days` 是请求的查询窗口，**不能**用 `points.length` 代替：实测后端只返回有访问的日期
 * （近 30 天可能只有 7 个点），除以点数会把日均放大到四五倍。
 */
export function summarizeTrend(points: DashboardApi.VisitTrendPoint[], days: number): TrendSummary {
  if (!points.length) return { total: 0, average: 0, peak: 0 };
  let total = 0;
  let peak = 0;
  points.forEach((point) => {
    const visits = Number(point.visits) || 0;
    total += visits;
    peak = Math.max(peak, visits);
  });
  return { total, average: days > 0 ? Math.round(total / days) : 0, peak };
}

/** 百分比取整；分母为 0 时给 0，避免 NaN / Infinity 漏到界面上 */
export function percentageOf(part: number, total: number): number {
  if (!total) return 0;
  return Math.round((part / total) * 100);
}

/**
 * 今日访问较昨日的环比（%，可为负）。
 *
 * 只在趋势序列**最后一天确实是今天**时才算：`todayVisits` 来自 stats、序列来自 trend，
 * 两个接口口径未必逐日一致，日期对不上时拿最后两天硬比会得出错误结论，宁可不显示。
 * 昨日为 0、序列不足两天时同样返回 null。
 */
export function todayDeltaPercent(points: DashboardApi.VisitTrendPoint[], todayVisits: number): number | null {
  if (points.length < 2) return null;
  const lastDate = String(points[points.length - 1]?.date ?? '').slice(0, 10);
  if (lastDate !== localDateKey()) return null;
  const yesterday = Number(points[points.length - 2]?.visits) || 0;
  if (yesterday <= 0) return null;
  return Math.round(((todayVisits - yesterday) / yesterday) * 100);
}

/** X 轴标签：`2026-10-26` 与 `2026-10-26T00:00:00` 都收敛成 `10-26`，不猜后端给的格式 */
export function toMonthDayLabel(value: string): string {
  const text = String(value ?? '');
  return text.length >= 10 ? text.slice(5, 10) : text;
}

/** 数字展示：千分位；非有限值落回 0 */
export function formatNumber(value: number): string {
  return Number.isFinite(value) ? value.toLocaleString('zh-CN') : '0';
}
