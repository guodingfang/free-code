import { ENV_KEYS, type EnvKey } from '@free-code/types';
import type { StorageRef } from './types';

const NUMBER_LITERAL_RE = /^-?\d+(\.\d+)?([eE][+-]?\d+)?/;

/**
 * 把超出安全整数范围的整数字面量改写成字符串：19 位雪花 ID 会被 JSON.parse 静默舍入，保留字面文本才符合意图。
 */
function quoteUnsafeIntegers(text: string): string {
  let result = '';
  let index = 0;
  let inString = false;
  while (index < text.length) {
    const char = text[index];
    if (inString) {
      result += char;
      if (char === '\\') {
        result += text[index + 1] ?? '';
        index += 2;
        continue;
      }
      if (char === '"') inString = false;
      index += 1;
      continue;
    }
    if (char === '"') {
      inString = true;
      result += char;
      index += 1;
      continue;
    }
    if (char === '-' || (char >= '0' && char <= '9')) {
      const numberMatch = NUMBER_LITERAL_RE.exec(text.slice(index));
      if (numberMatch) {
        const literal = numberMatch[0];
        // 只处理纯整数：小数 / 科学计数法本来就按浮点语义，不该变成字符串
        const isInteger = !literal.includes('.') && !/[eE]/.test(literal);
        result += isInteger && !Number.isSafeInteger(Number(literal)) ? `"${literal}"` : literal;
        index += literal.length;
        continue;
      }
    }
    result += char;
    index += 1;
  }
  return result;
}

/** 顶层纯整数字面量：直接按字符串保存，不参与 JSON 的数字转换 */
const BARE_INTEGER_RE = /^-?\d+$/;

/** 值文本解析：整数字面量按字符串，JSON 字面量按字面量，{{ }} 表达式 / 其余按字符串常量 */
export function parseValueText(text: string): unknown {
  const trimmed = (text ?? '').trim();
  if (!trimmed) return undefined;
  // 顶层整数一律存字符串：19 位 ID 会被 JSON.parse 静默舍入，而请求头 / query 本来就是字符串。
  // 小数与科学计数法仍按数字解析（确实是数值，无整数精度问题）。
  if (BARE_INTEGER_RE.test(trimmed)) return trimmed;
  try {
    return JSON.parse(quoteUnsafeIntegers(trimmed));
  } catch {
    return trimmed;
  }
}

export function stringifyValue(value: unknown): string {
  if (value === undefined || value === null) return '';
  if (typeof value === 'string') return value;
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

/**
 * 分环境值 → 文本：必须无损往返 —— 显式 `''` 写成 `""`、`null` 写成 `null`，否则重开表单会被当成未覆盖或改型。
 */
export function stringifyEnvValue(value: unknown): string {
  if (value === null) return 'null';
  if (typeof value === 'string') return parseValueText(value) === value ? value : JSON.stringify(value);
  return stringifyValue(value);
}

/** 分环境 raw 映射 → 文本映射（未知环境键原样保留，UI 只渲染 ENV_KEYS） */
export function stringifyEnvMap(source?: Record<string, unknown> | null): Partial<Record<EnvKey, string>> {
  const result: Partial<Record<EnvKey, string>> = {};
  if (!source || typeof source !== 'object' || Array.isArray(source)) return result;
  Object.keys(source).forEach((key) => {
    if (source[key] !== undefined) result[key as EnvKey] = stringifyEnvValue(source[key]);
  });
  return result;
}

/** 文本映射 → 分环境 raw 映射；留空 = 不覆盖，全部留空返回 undefined（不落键） */
export function parseEnvMap(source?: Partial<Record<EnvKey, string>> | null): Record<string, unknown> | undefined {
  const result: Record<string, unknown> = {};
  Object.keys(source || {}).forEach((key) => {
    const text = source?.[key as EnvKey];
    if (typeof text !== 'string' || !text.trim()) return;
    result[key] = parseValueText(text);
  });
  return Object.keys(result).length ? result : undefined;
}

/** 实际被覆盖的环境（按 ENV_KEYS 顺序；供徽标 / tooltip） */
export function envOverrideKeys(source?: Partial<Record<EnvKey, unknown>> | null): EnvKey[] {
  if (!source || typeof source !== 'object' || Array.isArray(source)) return [];
  return ENV_KEYS.filter((env) => Object.prototype.hasOwnProperty.call(source, env) && source[env] !== undefined);
}

/** 读取方式 → 读取器方法名；auto 用 `.value()`（对象 / 数组自动还原），list 另带分隔符 */
const STORAGE_METHOD: Record<StorageRef['mode'], string> = {
  auto: 'value',
  text: 'getItem',
  json: 'json',
  list: 'list',
};
export const DEFAULT_LIST_SEPARATOR = ',';

/** 生成存储读取表达式；key 用 JSON.stringify 转义，含引号 / 反斜杠也不会写坏表达式 */
export function storageExpr(ref: StorageRef): string {
  if (ref.mode === 'list') {
    const separator = ref.join ?? DEFAULT_LIST_SEPARATOR;
    return `{{ ${ref.kind}.list(${JSON.stringify(ref.key)}, ${JSON.stringify(separator)}) }}`;
  }
  return `{{ ${ref.kind}.${STORAGE_METHOD[ref.mode] ?? 'value'}(${JSON.stringify(ref.key)}) }}`;
}

/**
 * 存储读取表达式反向解析：只认 storageExpr 生成的形状，手写等价写法会落回「表达式」且原文保留。
 */
const STORAGE_EXPR_RE =
  /^\{\{\s*(sessionStorage|localStorage)\.(getItem|json|value)\(\s*("(?:[^"\\]|\\.)*")\s*\)\s*\}\}$/;
/** `.list(k)` / `.list(k, ",")`：拼接读取，等价于「auto + 拼接符」 */
const STORAGE_LIST_EXPR_RE =
  /^\{\{\s*(sessionStorage|localStorage)\.list\(\s*("(?:[^"\\]|\\.)*")\s*(?:,\s*("(?:[^"\\]|\\.)*")\s*)?\)\s*\}\}$/;
const METHOD_MODE: Record<string, StorageRef['mode']> = { getItem: 'text', json: 'json', value: 'auto' };

export function parseStorageExpr(text: string): StorageRef | null {
  const trimmed = (text ?? '').trim();
  try {
    const listHit = STORAGE_LIST_EXPR_RE.exec(trimmed);
    if (listHit) {
      return {
        kind: listHit[1] as StorageRef['kind'],
        mode: 'list',
        key: JSON.parse(listHit[2]),
        join: listHit[3] ? JSON.parse(listHit[3]) : DEFAULT_LIST_SEPARATOR,
      };
    }
    const hit = STORAGE_EXPR_RE.exec(trimmed);
    if (!hit) return null;
    return {
      kind: hit[1] as StorageRef['kind'],
      mode: METHOD_MODE[hit[2]] ?? 'auto',
      key: JSON.parse(hit[3]),
    };
  } catch {
    return null;
  }
}
