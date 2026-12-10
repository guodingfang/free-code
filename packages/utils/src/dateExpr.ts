/**
 * 表达式用的日期函数（`{{ date.today() }}`、`{{ date.range(-7, 0) }}`）。
 *
 * 默认输出 ISO 8601（本地零点 → UTC）：日期组件未配置 `valueFormat` 时 Element Plus 发出的是
 * Date 对象，JSON 序列化后就是这种形状，请求体也原样按它发；换格式会让页面填不进去、后端收不到。
 *
 * 全部按浏览器本地时区计算，只做「日」粒度的加减，不依赖第三方日期库。
 */

export type DateOutputFormat = 'iso' | 'date' | 'datetime';

/** 约束：不允许跨月 / 跨年，或限制最大跨度 */
export interface DateRangeOptions {
  /** none（默认）= 不限制；month = 不跨月；year = 不跨年 */
  cross?: 'none' | 'month' | 'year';
  /** 最大跨度（含首尾，如 7 = 最多 7 天）；< 1 视为 1 */
  maxSpanDays?: number;
  /** 业务年度起始日 `MM-DD`，缺省 `01-01`；仅 cross = 'year' 时有意义 */
  yearStart?: string;
  /** 输出格式，缺省 iso */
  format?: DateOutputFormat;
}

/** 纯日期串：没有时区，按「本地日历日」直接解释 */
const CIVIL_DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const YEAR_START_RE = /^(\d{1,2})-(\d{1,2})$/;

const pad2 = (value: number): string => String(value).padStart(2, '0');

/** 抹掉时分秒，得到本地零点；所有天数运算都在这上面做，避免 DST / 时区漂移 */
export function localMidnight(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function addDays(date: Date, days: number): Date {
  return localMidnight(new Date(date.getFullYear(), date.getMonth(), date.getDate() + days));
}

/** 日期间隔（按本地零点算，含夏令时的地区也不会出现 23/25 小时的误差） */
export function daysBetween(start: Date, end: Date): number {
  const ms = localMidnight(end).getTime() - localMidnight(start).getTime();
  return Math.round(ms / 86_400_000);
}

/**
 * 日期值 → 本地零点。三条口径：
 * - Date 对象：直接抹掉时分秒；
 * - 纯 `YYYY-MM-DD`：没有时区，按字面日历日解释；
 * - 带时间的 ISO（页面存的是「本地零点转 UTC」，如 +08:00 下的 `...T16:00:00.000Z`）：
 *   **按本地时区取年月日**。取字符串前缀会差一天，日期约束与默认值都会错位。
 */
export function parseCivilDate(value: unknown): Date | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : localMidnight(value);
  if (typeof value !== 'string') return null;
  const text = value.trim();
  if (!text) return null;

  const civilOnly = CIVIL_DATE_ONLY_RE.exec(text);
  if (civilOnly) {
    const year = Number(civilOnly[1]);
    const month = Number(civilOnly[2]);
    const day = Number(civilOnly[3]);
    const date = new Date(year, month - 1, day);
    // 反向校验：2026-02-30 会被 Date 进位成 3 月，按无效处理
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
    return date;
  }

  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime()) ? null : localMidnight(parsed);
}

/** `MM-DD` → `{ month, day }`；无效返回 `{ month: 1, day: 1 }`（默认自然年） */
export function parseYearStart(value: unknown): { month: number; day: number } {
  if (typeof value !== 'string') return { month: 1, day: 1 };
  const hit = YEAR_START_RE.exec(value.trim());
  if (!hit) return { month: 1, day: 1 };
  const month = Number(hit[1]);
  const day = Number(hit[2]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return { month: 1, day: 1 };
  // 用闰年校验日期合法性（02-29 允许）
  const probe = new Date(2024, month - 1, day);
  if (probe.getMonth() !== month - 1 || probe.getDate() !== day) return { month: 1, day: 1 };
  return { month, day };
}

export function formatDate(date: Date, format: DateOutputFormat = 'iso'): string {
  const safe = localMidnight(date);
  if (format === 'date') {
    return `${safe.getFullYear()}-${pad2(safe.getMonth() + 1)}-${pad2(safe.getDate())}`;
  }
  if (format === 'datetime') {
    return `${safe.getFullYear()}-${pad2(safe.getMonth() + 1)}-${pad2(safe.getDate())} 00:00:00`;
  }
  // 本地零点转 UTC：+08:00 下会写成前一天 16:00Z，与日期组件 Date 对象的序列化结果一致
  return safe.toISOString();
}

/**
 * 偏移量或日期串 → 绝对日期。
 * 数字按「相对今天的天数」解释（`-7` = 7 天前）；字符串按 `YYYY-MM-DD` 解释；认不出回落今天。
 */
export function resolveDay(value: unknown, today: Date): Date {
  if (typeof value === 'number' && Number.isFinite(value)) return addDays(today, Math.trunc(value));
  const parsed = parseCivilDate(value);
  return parsed ?? localMidnight(today);
}
