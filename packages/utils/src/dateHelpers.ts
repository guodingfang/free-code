/**
 * 表达式上下文里的 `date` 命名空间：`{{ date.today() }}`、`{{ date.range(-7, 0, { cross: 'month' }) }}`。
 *
 * 只接受字面量参数，不读 `vars` / `apis`：工具箱里的片段必须与页面状态无关，
 * 否则同一个片段在不同页面算出不同结果，还会和变量初始化顺序、循环引用纠缠。
 */

import {
  addDays,
  formatDate,
  localMidnight,
  resolveDay,
  type DateOutputFormat,
  type DateRangeOptions,
} from './dateExpr';
import { applyRangeLimit, isDayDisabled } from './dateRangeLimit';

export interface DateHelpers {
  today: (format?: DateOutputFormat) => string;
  offset: (days: number, format?: DateOutputFormat) => string;
  startOfMonth: (offsetMonths?: number, format?: DateOutputFormat) => string;
  startOfYear: (format?: DateOutputFormat) => string;
  /** 区间；参数可为「相对今天的天数」或 `YYYY-MM-DD` 串，返回 [起, 止] */
  range: (from: unknown, to: unknown, options?: DateRangeOptions) => [string, string];
  /** 整月：offsetMonths 0 = 本月、-1 = 上月；返回 [月首日, 月末日] */
  monthRange: (offsetMonths?: number, options?: DateRangeOptions) => [string, string];
  /** 年初至今 */
  yearToDate: (options?: DateRangeOptions) => [string, string];
  /** 判断某个日期在某约束下是否可选（日期选择器外侧复用同一份规则） */
  isDisabled: (day: unknown, start?: unknown, end?: unknown, options?: DateRangeOptions) => boolean;
  /** 指定日期加减天数；value 可为日期串、Date 或相对今天的天数 */
  addDays: (value: unknown, days?: number, format?: DateOutputFormat) => string;
  /** 当前小时（HH，两位） */
  hour: () => string;
}

/** `now` 可注入，便于单测固定「今天」 */
export function createDateHelpers(now: () => Date = () => new Date()): DateHelpers {
  const todayDate = () => localMidnight(now());

  return {
    today: (format = 'iso') => formatDate(todayDate(), format),
    offset: (days = 0, format = 'iso') => {
      const step = Number.isFinite(Number(days)) ? Math.trunc(Number(days)) : 0;
      return formatDate(addDays(todayDate(), step), format);
    },
    startOfMonth: (offsetMonths = 0, format = 'iso') => {
      const step = Number.isFinite(Number(offsetMonths)) ? Math.trunc(Number(offsetMonths)) : 0;
      const base = todayDate();
      return formatDate(new Date(base.getFullYear(), base.getMonth() + step, 1), format);
    },
    startOfYear: (format = 'iso') => {
      const base = todayDate();
      return formatDate(new Date(base.getFullYear(), 0, 1), format);
    },
    range: (from, to, options) => {
      const base = todayDate();
      const start = resolveDay(from, base);
      const end = resolveDay(to, base);
      // 先按约束裁剪，再格式化：顺序不能反，否则裁剪后的起点会用旧格式重新解释
      const limited = applyRangeLimit(start, end, options);
      const format = options?.format ?? 'iso';
      return [formatDate(limited.start, format), formatDate(limited.end, format)];
    },
    monthRange: (offsetMonths = 0, options) => {
      const step = Number.isFinite(Number(offsetMonths)) ? Math.trunc(Number(offsetMonths)) : 0;
      const base = todayDate();
      // 下个月的第 0 天 = 本月最后一天，比自己算 28/29/30/31 稳
      const start = new Date(base.getFullYear(), base.getMonth() + step, 1);
      const end = new Date(base.getFullYear(), base.getMonth() + step + 1, 0);
      const limited = applyRangeLimit(start, end, options);
      const format = options?.format ?? 'iso';
      return [formatDate(limited.start, format), formatDate(limited.end, format)];
    },
    yearToDate: (options) => {
      const base = todayDate();
      const limited = applyRangeLimit(new Date(base.getFullYear(), 0, 1), base, options);
      const format = options?.format ?? 'iso';
      return [formatDate(limited.start, format), formatDate(limited.end, format)];
    },
    isDisabled: (day, start, end, options) => {
      const base = todayDate();
      const dayDate = resolveDay(day, base);
      const startDate = start === undefined || start === null ? null : resolveDay(start, base);
      const endDate = end === undefined || end === null ? null : resolveDay(end, base);
      return isDayDisabled(dayDate, startDate, endDate, options);
    },
    addDays: (value, days = 1, format = 'iso') => {
      const base = resolveDay(value, todayDate());
      const step = Number.isFinite(Number(days)) ? Math.trunc(Number(days)) : 0;
      return formatDate(addDays(base, step), format);
    },
    hour: () => String(now().getHours()).padStart(2, '0'),
  };
}

/** 默认实例：上下文注入用它，无状态、可重复创建 */
export const dateHelpers: DateHelpers = createDateHelpers();
