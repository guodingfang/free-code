/**
 * 变量默认值求值：`defaultValue` 里写 `{{ date.range(-7, 0) }}` 时，在写入运行时值的那一刻求值。
 *
 * 三条原则：
 * 1. **定义不动**：`defaults` / `PageVariable.defaultValue` 始终保留表达式原文，求值结果只进 `values`。
 *    否则保存一次就把「近 7 天」冻结成某个具体日期。
 * 2. **在写入处求值，不是在建基准处**：`resetVariable` 因此天然重算成「当天」，而不是页面打开时那天。
 * 3. **上下文封闭**：只有 `date` + 已就位的变量值 + 只读存储，**不含 `apis`** —— 变量默认值先于接口加载，
 *    引用接口只会稳定拿到 undefined。
 */

import { cloneDeep } from 'lodash-es';
import { dateHelpers, localStorageReader, resolveExpressions, sessionStorageReader } from '@free-code/utils';

/** 默认值求值用的最小上下文 */
export function buildDefaultValueContext(values: Record<string, any>): Record<string, any> {
  return {
    date: dateHelpers,
    vars: values,
    sessionStorage: sessionStorageReader,
    localStorage: localStorageReader,
  };
}

/**
 * 求值一个默认值（深拷贝后求值，不改入参）。
 * 表达式写错时 `resolveExpressions` 保留原文并 warn，这里不再二次处理。
 */
export function resolveVariableDefault(value: unknown, context: Record<string, any>): any {
  if (value === null || value === undefined) return value;
  return resolveExpressions(cloneDeep(value), context);
}

/** 按路径取出的片段也要先求值：`resetPath('a.b')` 不能把表达式文本塞回字段位 */
export function resolveVariableDefaultAt(value: unknown, path: string[], context: Record<string, any>): any {
  const segment = path.length
    ? path.reduce<any>((current, key) => (current == null ? current : current[key]), value)
    : value;
  return resolveVariableDefault(segment, context);
}
