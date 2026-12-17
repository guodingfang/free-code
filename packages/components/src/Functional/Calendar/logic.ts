import { readField } from '../../Scene/shared/fieldAccess';

export interface CalendarTypeDef {
  value: string;
  label: string;
  backgroundColor: string;
  color: string;
}

export interface CalendarChangePayload {
  date: string;
}

const pad2 = (value: number): string => String(value).padStart(2, '0');

export function formatCalendarDate(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function formatCalendarMonthKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`;
}

/** 按月份行数给单元格高度：行数少时格子更高，整月日历总高度保持稳定（沿用原交易日历的算法） */
export function resolveCalendarCellHeight(displayDate: Date, configured?: unknown): string {
  const configuredText = configured === undefined || configured === null ? '' : String(configured).trim();
  if (configuredText) return /^\d+(\.\d+)?$/.test(configuredText) ? `${configuredText}px` : configuredText;

  const year = displayDate.getFullYear();
  const month = displayDate.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstWeekday = new Date(year, month, 1).getDay();
  if (daysInMonth === 31 && (firstWeekday === 5 || firstWeekday === 6)) return '100px';
  if (daysInMonth === 30) return firstWeekday === 6 ? '100px' : '122px';
  if (daysInMonth === 28 && firstWeekday === 0) return '156px';
  return '122px';
}

/** 类型值 → 标签定义；接口数组里的类型码按字符串匹配，数字与字符串写法都认 */
export function buildCalendarTypeMap(types: unknown): Record<string, CalendarTypeDef> {
  const map: Record<string, CalendarTypeDef> = {};
  if (!Array.isArray(types)) return map;
  types.forEach((item: any) => {
    if (!item || typeof item !== 'object') return;
    const rawValue = item.value;
    if (rawValue === undefined || rawValue === null || rawValue === '') return;
    const value = String(rawValue);
    map[value] = {
      value,
      label: item.label === undefined || item.label === null ? value : String(item.label),
      backgroundColor:
        item.backgroundColor === undefined || item.backgroundColor === null ? '' : String(item.backgroundColor),
      color: item.color === undefined || item.color === null ? '' : String(item.color),
    };
  });
  return map;
}

/** 日历数据归一：接口 / 静态 JSON 的「日期 → 类型值数组」；dataField 可取嵌套对象 */
export function normalizeCalendarMap(raw: unknown, dataField?: string): Record<string, string[]> {
  let value = raw;
  if (typeof value === 'string') {
    const text = value.trim();
    if (!text) return {};
    try {
      value = JSON.parse(text);
    } catch {
      return {};
    }
  }
  if (dataField) value = readField(value, dataField);
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};

  const map: Record<string, string[]> = {};
  Object.entries(value as Record<string, unknown>).forEach(([rawDate, rawCodes]) => {
    const date = String(rawDate ?? '').trim();
    if (!date) return;
    const list = Array.isArray(rawCodes) ? rawCodes : rawCodes === undefined || rawCodes === null ? [] : [rawCodes];
    const codes = list
      .filter((code) => code !== undefined && code !== null && code !== '' && typeof code !== 'object')
      .map((code) => String(code));
    if (codes.length) map[date] = codes;
  });
  return map;
}
