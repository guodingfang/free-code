import type { PageVariable, VariableWriteRule } from '@free-code/types';

/** 页面变量类型的中文说明（下拉里标注对象类型，提示可以选到字段） */
export const VAR_TYPE_LABEL: Record<string, string> = {
  string: '字符串',
  number: '数字',
  boolean: '布尔',
  object: '对象',
};

/** 路径最后一段：`query.size` → `size`，`records[0].id` → `id` */
export const lastSegmentOf = (path: string): string => {
  const segments = (path || '').split(/[.[\]]+/).filter(Boolean);
  return segments[segments.length - 1] || '';
};

/**
 * 样例数据 / 变量默认值 → 可写入的叶子路径。
 * 对象继续下钻；数组视为叶子（整段数据一般整体写入变量，不对元素逐个匹配）。
 */
export function leafPathsOf(value: unknown, prefix = '', depth = 0, out: string[] = []): string[] {
  if (depth > 4 || value === null || typeof value !== 'object') return out;
  if (Array.isArray(value)) {
    if (prefix) out.push(prefix);
    return out;
  }
  Object.entries(value as Record<string, unknown>).forEach(([key, child]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    if (child !== null && typeof child === 'object' && !Array.isArray(child)) {
      leafPathsOf(child, path, depth + 1, out);
    } else {
      out.push(path);
    }
  });
  return out;
}

/** 页面变量的字段路径（来自默认值的对象结构；标量变量返回空数组） */
export const variableShapePaths = (variable?: PageVariable | null): string[] => {
  const value = variable?.defaultValue;
  if (!value || typeof value !== 'object') return [];
  return leafPathsOf(value);
};

/** 自动创建变量时的类型 / 默认值种子：只取结构类型，不把真实响应值写进页面 JSON */
export function variableSeedOf(value: unknown): {
  type: 'string' | 'number' | 'boolean' | 'object';
  defaultValue: any;
} {
  if (Array.isArray(value)) return { type: 'object', defaultValue: [] };
  if (value !== null && typeof value === 'object') return { type: 'object', defaultValue: {} };
  if (typeof value === 'number') return { type: 'number', defaultValue: 0 };
  if (typeof value === 'boolean') return { type: 'boolean', defaultValue: false };
  return { type: 'string', defaultValue: '' };
}

/**
 * 编辑器行 → 保存用的规则：丢空变量行、trim；同一变量同一字段后写的覆盖先写的
 * （与运行时按顺序执行的结果一致，避免落库一堆互相覆盖的重复行）。
 */
export function resolveVariableWrites(rows: VariableWriteRule[] | undefined): VariableWriteRule[] {
  const map = new Map<string, VariableWriteRule>();
  (rows || []).forEach((row) => {
    const variable = (row.variable || '').trim();
    if (!variable) return;
    const source = (row.source || '').trim();
    const target = (row.target || '').trim();
    map.set(`${variable}::${target}`, { variable, ...(source ? { source } : {}), ...(target ? { target } : {}) });
  });
  return Array.from(map.values());
}

/** 按名字猜对应字段：先整路径相等，再按最后一段唯一匹配 */
export const matchByName = (candidates: string[], path: string): string => {
  const trimmed = (path || '').trim();
  if (!trimmed || !candidates.length) return '';
  const exact = candidates.find((candidate) => candidate === trimmed);
  if (exact) return exact;
  const segment = lastSegmentOf(trimmed);
  if (!segment) return '';
  const bySegment = candidates.filter((candidate) => lastSegmentOf(candidate) === segment);
  return bySegment.length === 1 ? bySegment[0] : '';
};
