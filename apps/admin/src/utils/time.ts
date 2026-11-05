/**
 * 后端时间戳形如 `2026-10-26T17:19:47.118`（服务器本地时间，不带时区）：`new Date()` 按浏览器本地时区解析，
 * 仅在「服务器与浏览器同一时区」的前提下算相对时间才安全；解析失败时原样返回。
 */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const pad = (value: number) => String(value).padStart(2, '0');

function toDate(value: string): Date | null {
  // `2026-10-26 17:19:47` 这种空格分隔的写法在部分浏览器里不被 Date 接受
  const normalized = value.includes('T') ? value : value.replace(' ', 'T');
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** 本地日期键 `YYYY-MM-DD`，用来和趋势序列里的日期对齐 */
export function localDateKey(date = new Date()): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function formatClockTime(date = new Date()): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** `2026-11-04 16:08:35` → 日期与时间分开，列表里两行展示更易扫读 */
export function splitDateTime(value?: string | null): { date: string; time: string } {
  if (!value) return { date: '—', time: '' };
  const [date, time] = value.split(' ');
  return { date, time: time ?? '' };
}

/**
 * 相对时间：刚刚 / n 分钟前 / n 小时前 / n 天前；
 * 超过一周给日期（同年 `MM-DD`，跨年 `YYYY-MM-DD`）。空值与非法值分别给 `—` 和原串。
 */
export function formatRelativeTime(value?: string | null): string {
  if (!value) return '—';
  const date = toDate(value);
  if (!date) return value;
  const elapsed = Date.now() - date.getTime();
  if (elapsed < MINUTE) return '刚刚';
  if (elapsed < HOUR) return `${Math.floor(elapsed / MINUTE)} 分钟前`;
  if (elapsed < DAY) return `${Math.floor(elapsed / HOUR)} 小时前`;
  if (elapsed < 7 * DAY) return `${Math.floor(elapsed / DAY)} 天前`;
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return sameYear ? `${pad(date.getMonth() + 1)}-${pad(date.getDate())}` : localDateKey(date);
}
