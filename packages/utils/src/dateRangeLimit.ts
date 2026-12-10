/**
 * 日期区间约束的唯一实现：默认值生成（表达式 `date.range`）与日期选择器禁用规则都走这里，
 * 保证「默认值算出来的区间」和「用户手选的区间」口径完全一致。
 *
 * 语义对齐旧系统的 `usePickerDisabled`：unit + gap（不跨年 / 不跨月 / 最长 N 天）。
 */

import {
  addDays,
  daysBetween,
  formatDate,
  localMidnight,
  parseCivilDate,
  parseYearStart,
  type DateOutputFormat,
  type DateRangeOptions,
} from './dateExpr';

export interface ResolvedRangeLimit {
  cross: 'none' | 'month' | 'year';
  /** 含首尾的最大天数；undefined = 不限制 */
  maxSpanDays?: number;
  /** 业务年度起始日 */
  yearStart: { month: number; day: number };
}

export interface DateRange {
  start: Date;
  end: Date;
}

export function resolveRangeLimit(options?: DateRangeOptions | null): ResolvedRangeLimit {
  const cross = options?.cross === 'month' || options?.cross === 'year' ? options.cross : 'none';
  // 只有「没设置」才是不限制；设了一个 ≤0 的数按 1 天算（否则等于静默取消约束）
  const rawSpan = options?.maxSpanDays;
  const numericSpan = rawSpan === undefined || rawSpan === null ? Number.NaN : Number(rawSpan);
  const maxSpanDays = Number.isFinite(numericSpan) ? Math.max(1, Math.trunc(numericSpan)) : undefined;
  return { cross, maxSpanDays, yearStart: parseYearStart(options?.yearStart) };
}

/** 某个日期所属「业务年度」的起始日（yearStart 非 01-01 时按该分界归年） */
export function businessYearStart(date: Date, yearStart: { month: number; day: number }): Date {
  const safe = localMidnight(date);
  const boundaryThisYear = new Date(safe.getFullYear(), yearStart.month - 1, yearStart.day);
  const year = safe.getTime() >= boundaryThisYear.getTime() ? safe.getFullYear() : safe.getFullYear() - 1;
  return new Date(year, yearStart.month - 1, yearStart.day);
}

/**
 * 把区间裁进约束内。顺序固定：**先 cross 再 maxSpan** ——
 * 反过来的话，按最大跨度推出来的起点可能又落回上个月 / 上一年，等于没约束住。
 */
export function applyRangeLimit(start: Date, end: Date, options?: DateRangeOptions | null): DateRange {
  const fallback = localMidnight(new Date());
  let from = Number.isNaN(start?.getTime?.() ?? NaN) ? fallback : localMidnight(start);
  let to = Number.isNaN(end?.getTime?.() ?? NaN) ? fallback : localMidnight(end);
  // 传反了按交换处理，不让调用方先排序
  if (to.getTime() < from.getTime()) [from, to] = [to, from];

  const limit = resolveRangeLimit(options);

  if (limit.cross === 'month') {
    const boundary = new Date(to.getFullYear(), to.getMonth(), 1);
    if (from.getTime() < boundary.getTime()) from = boundary;
  } else if (limit.cross === 'year') {
    const boundary = businessYearStart(to, limit.yearStart);
    if (from.getTime() < boundary.getTime()) from = boundary;
  }

  if (limit.maxSpanDays !== undefined) {
    const earliest = addDays(to, -(limit.maxSpanDays - 1));
    if (from.getTime() < earliest.getTime()) from = earliest;
  }

  if (from.getTime() > to.getTime()) from = to;
  return { start: from, end: to };
}

/**
 * 选择器禁用判定：只在「已选起点、还没选终点」时生效（两侧都选完就不再拦，允许用户重选）。
 * 复用 `applyRangeLimit`：候选区间被裁剪过 = 这个日期不合法。
 */
export function isDayDisabled(
  day: Date,
  start: Date | null | undefined,
  end: Date | null | undefined,
  options?: DateRangeOptions | null,
): boolean {
  if (!start || end) return false;
  const picked = localMidnight(start);
  const candidate = localMidnight(day);
  if (candidate.getTime() === picked.getTime()) return false;
  const forward = daysBetween(picked, candidate) >= 0;
  const candidateStart = forward ? picked : candidate;
  const candidateEnd = forward ? candidate : picked;
  const clamped = applyRangeLimit(candidateStart, candidateEnd, options);
  return clamped.start.getTime() !== candidateStart.getTime() || clamped.end.getTime() !== candidateEnd.getTime();
}

/** 日期组件值的规范化选项：区间规则 + 组件自己的 valueFormat */
export interface NormalizeRangeOptions {
  /** 属性面板里配的区间规则；缺省不限制 */
  rangeLimit?: DateRangeOptions | null;
  /** 组件 `formWrap.valueFormat`：'YYYY-MM-DD' / 'YYYY-MM-DD HH:mm:ss' / 缺省（保持入参形状） */
  valueFormat?: string;
}

/** 入参是 ISO（含 T）就按 ISO 输出，否则按纯日期输出 —— 保持原有的序列化形状 */
function outputFormatOf(sample: string | undefined, valueFormat?: string): DateOutputFormat {
  const format = (valueFormat || '').trim();
  if (/H/i.test(format)) return 'datetime';
  if (/^Y{4}-M{2}-D{2}$/i.test(format)) return 'date';
  if (sample && sample.includes('T')) return 'iso';
  return 'date';
}

/**
 * 把绑定的区间值收敛成「符合区间规则 + 组件 valueFormat」的形状。
 * 返回 null 表示不需要处理（值不是两元素数组 / 解析不出日期）。
 *
 * 用途：变量默认值是 `{{ date.range(-7, 0) }}` 时，3 月初会算出跨月区间；
 * 组件配了「不跨月」就必须把显示值与数据一起收敛，否则页面看到的和发出去的不一致。
 */
export function normalizeRangeValue(value: unknown, options: NormalizeRangeOptions = {}): string[] | null {
  if (!Array.isArray(value) || value.length !== 2) return null;
  const [rawStart, rawEnd] = value;
  const start = parseCivilDate(rawStart);
  const end = parseCivilDate(rawEnd);
  if (!start || !end) return null;

  const limited = applyRangeLimit(start, end, options.rangeLimit);
  const format = outputFormatOf(typeof rawStart === 'string' ? rawStart : undefined, options.valueFormat);
  return [formatDate(limited.start, format), formatDate(limited.end, format)];
}

/**
 * 是否需要把收敛结果写回变量：只在「日期天」不同时才写。
 * 仅时区表示不同（UTC 零点 vs 本地零点）不改写，避免为一次时区换算去动用户数据。
 */
export function rangeNeedsRewrite(current: unknown, next: string[] | null): boolean {
  if (!next || !Array.isArray(current) || current.length !== next.length) return false;
  return next.some((item, index) => {
    const before = parseCivilDate(current[index]);
    const after = parseCivilDate(item);
    return !before || !after || before.getTime() !== after.getTime();
  });
}
