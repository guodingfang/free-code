import type { ApiTransform } from '@free-code/types';

/** 数据概要：数组给条数，对象给字段数 */
export const summarize = (data: any): string => {
  if (Array.isArray(data)) return `共 ${data.length} 条`;
  if (data && typeof data === 'object') return `${Object.keys(data).length} 个字段`;
  if (data === null || data === undefined) return '';
  return typeof data;
};

/** 转换规则的一行摘要（tooltip 与列表共用） */
export const ruleSummary = (rule: ApiTransform): string => {
  const prefix = rule.path ? `[${rule.path}] ` : '';
  if (rule.type === 'rename') return `${prefix}重命名 ${rule.from} → ${rule.to}`;
  if (rule.type === 'setValue') return `${prefix}${rule.field} = ${rule.value}`;
  if (rule.type === 'mapTo') {
    const entries = Object.entries(rule.mapping);
    if (!entries.length) return `${prefix}字段投影（空）`;
    return `${prefix}投影 ${entries.map(([target, source]) => `${target}←${source}`).join('、')}`;
  }
  return rule.valueField
    ? `${prefix}键值字典 ${rule.keyField} → ${rule.valueField}`
    : `${prefix}键值字典 ${rule.keyField} → 整行`;
};
