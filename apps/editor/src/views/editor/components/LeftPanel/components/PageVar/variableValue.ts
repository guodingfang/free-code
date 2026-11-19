/**
 * 页面变量的「草稿值」：标量用原生类型给控件（开关吃 boolean、数字框吃 number），
 * 对象 / 数组用 JSON 文本给代码编辑器。保存时再收敛成 PageVariable.defaultValue。
 *
 * 纯函数，便于单测；弹框只负责排版。
 */

import type { VariableValueType } from '@free-code/utils';

/** 草稿值：string / number / boolean 是原生值，object / array 是 JSON 文本 */
export type VariableDraftValue = string | number | boolean | undefined;

/** JSON 文本类默认值（走代码编辑器） */
export function isJsonValueType(type: VariableValueType): type is 'object' | 'array' {
  return type === 'object' || type === 'array';
}

function parseJsonText(text: string): { ok: true; value: unknown } | { ok: false; error: string } {
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    return { ok: false, error: `JSON 格式有误：${detail}` };
  }
}

/** 已有值 → 草稿值；对象 / 数组统一 2 空格缩进，空值给该类型的空形态 */
export function toDraftValue(raw: unknown, type: VariableValueType): VariableDraftValue {
  if (isJsonValueType(type)) {
    if (Array.isArray(raw) || (raw !== null && typeof raw === 'object')) return JSON.stringify(raw, null, 2);
    if (typeof raw === 'string' && raw.trim()) return raw;
    return type === 'array' ? '[]' : '{}';
  }
  if (type === 'boolean') return raw === true || raw === 'true' || raw === 1 || raw === '1';
  if (type === 'number') {
    if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
    if (typeof raw === 'string' && raw.trim() !== '' && Number.isFinite(Number(raw))) return Number(raw);
    return undefined;
  }
  if (raw === undefined || raw === null) return '';
  if (typeof raw === 'object') return JSON.stringify(raw);
  return String(raw);
}

/** 切类型时给一个与控件匹配的空值，避免把上一种类型的值带过去 */
export function emptyDraftValue(type: VariableValueType): VariableDraftValue {
  if (type === 'boolean') return false;
  if (type === 'number') return undefined;
  if (type === 'object') return '{}';
  if (type === 'array') return '[]';
  return '';
}

/**
 * 草稿值 → 落库值。JSON 类返回解析结果（调用前必须已通过 `validateDraftValue`）。
 * number 留空返回 undefined（= 不设默认值），string 保留空串。
 */
export function fromDraftValue(value: VariableDraftValue, type: VariableValueType): unknown {
  if (type === 'boolean') return value === true;
  if (type === 'number') {
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) return Number(value);
    return undefined;
  }
  if (isJsonValueType(type)) {
    const text = typeof value === 'string' ? value : JSON.stringify(value ?? null);
    const parsed = parseJsonText(text.trim() || (type === 'array' ? '[]' : '{}'));
    return parsed.ok ? parsed.value : undefined;
  }
  return value === undefined || value === null ? '' : String(value);
}

/**
 * 保存前校验：JSON 类必须是合法 JSON 且形态匹配（别把 `{"a":1}` 存成数组），
 * 数字类必须能解析成有限数字。返回错误文案，null = 通过。
 */
export function validateDraftValue(value: VariableDraftValue, type: VariableValueType): string | null {
  if (type === 'number') {
    if (value === undefined || value === '') return null;
    const parsed = typeof value === 'number' ? value : Number(value);
    return Number.isFinite(parsed) ? null : '默认值必须是数字';
  }
  if (!isJsonValueType(type)) return null;

  const text = typeof value === 'string' ? value.trim() : JSON.stringify(value ?? null);
  if (!text) return null;
  const parsed = parseJsonText(text);
  if (!parsed.ok) return parsed.error;
  if (type === 'array') {
    return Array.isArray(parsed.value) ? null : '这个类型要求默认值是数组，例如 [1,2,3]';
  }
  const isPlainObject = parsed.value !== null && typeof parsed.value === 'object' && !Array.isArray(parsed.value);
  return isPlainObject ? null : '这个类型要求默认值是对象，例如 {"page":1}';
}

/** 行内预览：让用户看清最终会存成什么（对象 / 数组压缩成一行） */
export function describeDraftValue(value: VariableDraftValue, type: VariableValueType): string {
  if (type === 'number') return value === undefined || value === '' ? '未设置默认值' : String(value);
  if (type === 'boolean') return value === true ? 'true' : 'false';
  if (isJsonValueType(type)) {
    const text = typeof value === 'string' ? value.trim() : '';
    if (!text) return '未设置默认值';
    const parsed = parseJsonText(text);
    if (!parsed.ok) return 'JSON 尚不合法';
    return JSON.stringify(parsed.value);
  }
  const text = value === undefined || value === null ? '' : String(value);
  return text ? JSON.stringify(text) : '空字符串';
}
