import { ENV_KEYS, type EnvKey } from '@free-code/types';
import type { StorageRef } from './types';

const NUMBER_LITERAL_RE = /^-?\d+(\.\d+)?([eE][+-]?\d+)?/;

/**
 * 把「超出安全整数范围」的整数字面量改写成字符串字面量，供 JSON.parse 使用。
 *
 * 19 位的雪花 ID（如 tenantid=1955895446807285762）超出 Number.MAX_SAFE_INTEGER，
 * JSON.parse 会静默舍入成 1955895446807285800 —— 配在请求头上就是「值填对了，
 * 发出去是另一个数」，且没有任何报错。这类值在拦截器里只当字符串用（setHeader
 * 本来就走 String()），保留字面文本才符合用户意图。
 *
 * 只扫描字符串之外的部分：字符串内部原样保留，否则会破坏 JSON 结构。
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
  // 顶层整数一律存字符串：19 位雪花 ID 超出 Number.MAX_SAFE_INTEGER，JSON.parse 会静默
  // 舍入（…5762 → …5800）；而请求头 / query 最终本来就是字符串，当数字用没有任何收益。
  // 小数与科学计数法仍按数字解析 —— 它们确实是数值，且不存在整数精度问题。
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
 * 分环境值 → 文本（raw JSON → 可编辑文本）。
 *
 * 与 stringifyValue 的差别是必须能**无损往返**：显式 `''` 要写成 `""`、`null` 要写成 `null`，
 * 否则再次打开表单时会被当成「未覆盖」或改型。字符串做一次 parseValueText 往返校验，
 * 会被改型（如 `"null"`、`"1.5"`、带首尾空格）时改用 JSON 字符串字面量保原样。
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

/** 生成存储读取表达式；key 用 JSON.stringify 转义，含引号 / 反斜杠也不会写坏表达式 */
export function storageExpr(ref: StorageRef): string {
  const method = ref.asJson ? 'json' : 'getItem';
  return `{{ ${ref.kind}.${method}(${JSON.stringify(ref.key)}) }}`;
}

/**
 * 存储读取表达式的反向解析（表单打开时用它把落盘文本还原成「值类型 = 存储」）。
 * 只认 storageExpr 生成的那一种形状 —— 手写的等价写法（单引号、变量拼 key）解析不出来，
 * 会落回「表达式」类型，值文本原样保留，不会丢内容。
 */
const STORAGE_EXPR_RE = /^\{\{\s*(sessionStorage|localStorage)\.(getItem|json)\(\s*("(?:[^"\\]|\\.)*")\s*\)\s*\}\}$/;

export function parseStorageExpr(text: string): StorageRef | null {
  const hit = STORAGE_EXPR_RE.exec((text ?? '').trim());
  if (!hit) return null;
  try {
    return {
      kind: hit[1] as StorageRef['kind'],
      asJson: hit[2] === 'json',
      key: JSON.parse(hit[3]),
    };
  } catch {
    return null;
  }
}
