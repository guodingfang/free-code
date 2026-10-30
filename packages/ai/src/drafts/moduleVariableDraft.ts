import type { AiStreamDone } from '../stream/types';
import { extractJsonValue, isPlainRecord, pickText } from '../json';
import type { ModuleVariableType } from '@free-code/types';
import type { AiDraftParseResult } from './types';

/** 管理端「模块变量」AI 生成：`code` 是 `{{ vars.code }}` 引用键并另有中文展示名（区别于页面变量的 name） */

const VARIABLE_TYPES: ModuleVariableType[] = ['string', 'number', 'boolean', 'object'];
const CODE_PATTERN = /^[A-Za-z_][A-Za-z0-9_]{0,39}$/;
const UNSAFE_CODES = new Set(['__proto__', 'constructor', 'prototype']);
const MAX_CODE = 40;
const MAX_NAME = 50;
const MAX_DESCRIPTION = 100;
const MAX_TEXT = 200;

const RULES = [
  '只输出 JSON，不要输出 Markdown 代码围栏或额外说明。',
  '顶层字段：{ code, name, valueType, value, description?, explanation? }。',
  'code 是模块级变量编码（编辑器里通过 {{ vars.code }} 引用），英文小写蛇形或小驼峰，只能字母 / 数字 / 下划线且不以数字开头，不要与 existingVariables 重复。',
  'name 是中文展示名（如「站点名称」），2–12 字。',
  'valueType 只能是 string / number / boolean / object。',
  'value 必须与 valueType 匹配：object 给对象字面量（不要给 JSON 字符串），number 给数字，boolean 给 true / false，string 给字符串。',
  'description 用不超过 20 字说明用途。',
  '全部使用简体中文（code 除外）。',
];

const OUTPUT_EXAMPLE = {
  code: 'site_name',
  name: '站点名称',
  valueType: 'string',
  value: '设备管理平台',
  description: '全站展示的站点名称',
  explanation: '为模块补充站点信息变量',
};

const TYPE_LABELS: Record<ModuleVariableType, string> = {
  string: '字符串',
  number: '数字',
  boolean: '布尔',
  object: '对象',
};

/** 面板预览与「应用到表单」用的模块变量草稿 */
export interface ModuleVariableDraft {
  code: string;
  name: string;
  valueType: ModuleVariableType;
  value: unknown;
  description: string;
  explanation: string;
}

export interface ModuleVariableContextInput {
  /** 模块里已有的变量：用于去重，也让模型了解命名风格 */
  existing?: Array<{ code?: string; name?: string; valueType?: string; description?: string }> | null;
  /** 归属模块名称（模块 ID 由用户在表单里选，模型不参与） */
  modules?: Array<{ name: string }> | null;
  /** 上一版草稿：继续调整时作为当前值发送 */
  current?: ModuleVariableDraft | null;
}

function clip(value: string, max = MAX_TEXT): string {
  return value.length > max ? `${value.slice(0, max)}…` : value;
}

function textOf(value: unknown, max = MAX_TEXT): string {
  return typeof value === 'string' ? clip(value.trim(), max) : '';
}

function sanitizeCode(value: string): string {
  const ascii = value
    .trim()
    .replace(/[^A-Za-z0-9_]+/g, '_')
    .replace(/^_+/, '')
    .replace(/_+$/, '')
    .slice(0, MAX_CODE - 2);
  if (!ascii) return '';
  return /^[A-Za-z_]/.test(ascii) ? ascii : `v_${ascii}`;
}

function coerceValue(value: unknown, type: ModuleVariableType): unknown {
  if (type === 'number') {
    const num = typeof value === 'number' ? value : Number(String(value ?? ''));
    return Number.isFinite(num) ? num : 0;
  }
  if (type === 'boolean') return value === true || value === 'true' || value === 1 || value === '1';
  if (type === 'object') {
    if (isPlainRecord(value)) return value;
    if (Array.isArray(value)) return value;
    if (typeof value === 'string' && value.trim()) {
      const parsed = extractJsonValue(value);
      if (parsed !== undefined) return parsed;
    }
    return {};
  }
  if (value === undefined || value === null) return '';
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value);
    } catch {
      return '';
    }
  }
  return String(value);
}

export function buildModuleVariableContext(input: ModuleVariableContextInput = {}): Record<string, unknown> {
  return {
    variableSchema: {
      version: 1,
      locale: 'zh-CN',
      scope: 'module',
      rules: RULES,
      outputExample: OUTPUT_EXAMPLE,
      variableTypes: VARIABLE_TYPES,
    },
    existingVariables: (input.existing || []).slice(0, 60).map((variable) => ({
      code: variable.code || '',
      ...(variable.name ? { name: clip(variable.name, MAX_NAME) } : {}),
      valueType: VARIABLE_TYPES.includes(variable.valueType as ModuleVariableType) ? variable.valueType : 'string',
      ...(variable.description ? { description: clip(variable.description, 60) } : {}),
    })),
    modules: (input.modules || []).slice(0, 50).map((module) => ({ name: module.name })),
    ...(input.current
      ? {
          currentVariable: {
            code: input.current.code,
            name: input.current.name,
            valueType: input.current.valueType,
            value: input.current.value,
            ...(input.current.description ? { description: input.current.description } : {}),
          },
        }
      : {}),
  };
}

/** 兼容 `{ variable }` / `{ variables: [...] }` / 顶层对象 / 顶层数组四种形状 */
function draftRecordOf(raw: unknown): Record<string, unknown> | null {
  if (Array.isArray(raw)) return isPlainRecord(raw[0]) ? raw[0] : null;
  if (!isPlainRecord(raw)) return null;

  for (const key of ['variable', 'moduleVariable', 'draft']) {
    const nested = raw[key];
    if (isPlainRecord(nested)) return nested;
  }

  const list = [raw.variables, raw.items, raw.list].find((value) => Array.isArray(value) && value.length) as
    unknown[] | undefined;
  if (list) return isPlainRecord(list[0]) ? list[0] : null;

  return raw;
}

/** 模型输出一律不可信：编码去重/收敛、类型白名单、默认值按类型重建 */
export function normalizeModuleVariableDraft(raw: unknown, existingCodes?: string[] | null): AiDraftParseResult {
  const record = draftRecordOf(raw);
  if (!record) return { value: null, error: 'AI 结果不是 JSON 对象或数组' };

  const rawCode = textOf(record.code ?? record.key ?? record.name, 60);
  if (!rawCode) return { value: null, error: 'AI 结果里没有变量编码' };

  const code = sanitizeCode(rawCode);
  if (!code || !CODE_PATTERN.test(code) || UNSAFE_CODES.has(code)) {
    return { value: null, error: `AI 返回的变量编码「${rawCode}」不合法，请换个描述重试` };
  }

  const existing = new Set((existingCodes || []).filter(Boolean));
  if (existing.has(code)) {
    return { value: null, error: `变量编码 ${code} 已存在，请直接编辑该变量，或换个需求再生成` };
  }

  const rawType = textOf(record.valueType ?? record.type, 20).toLowerCase() as ModuleVariableType;
  const valueType = VARIABLE_TYPES.includes(rawType) ? rawType : 'string';
  const value = coerceValue(record.value ?? record.defaultValue ?? record.default, valueType);
  const name = textOf(record.name ?? record.label ?? record.title, MAX_NAME) || code;
  const description = textOf(record.description ?? record.remark, MAX_DESCRIPTION);

  const warnings: string[] = [];
  if (rawCode !== code) warnings.push(`变量编码已整理为 ${code}`);
  if (rawType && !VARIABLE_TYPES.includes(rawType)) {
    warnings.push(`值类型 ${rawType} 不在 string/number/boolean/object 内，已按 string 处理`);
  }

  const explanation = pickText(record.explanation, record.reason, record.summary);
  return {
    value: { code, name, valueType, value, description, explanation },
    ...(warnings.length ? { warnings } : {}),
  };
}

/** 优先结构化 `done.result.schema`，其次正文 JSON；不做事后兜底 */
export function parseModuleVariableDraft(done: AiStreamDone, existingCodes?: string[] | null): AiDraftParseResult {
  const attachExplanation = (parsed: AiDraftParseResult) => {
    const draft = parsed.value as ModuleVariableDraft | null;
    if (draft && !draft.explanation) draft.explanation = pickText(done.result?.explanation);
    return parsed;
  };

  const structured = done.result?.schema;
  if (structured !== undefined && structured !== null) {
    const parsed = normalizeModuleVariableDraft(structured, existingCodes);
    if (parsed.value) return attachExplanation(parsed);
  }

  const text = pickText(done.result?.content, done.content);
  const extracted = extractJsonValue(text);
  if (extracted !== undefined) {
    const parsed = normalizeModuleVariableDraft(extracted, existingCodes);
    if (parsed.value) return attachExplanation(parsed);
    return parsed;
  }

  return { value: null, error: 'AI 没有返回可解析的 JSON 变量配置' };
}

export function formatModuleVariablePreview(value: unknown): string {
  const draft = value as ModuleVariableDraft | null;
  if (!draft?.code) return '没有可应用的变量';
  const lines = [
    `编码：${draft.code}`,
    `名称：${draft.name}`,
    `值类型：${TYPE_LABELS[draft.valueType] || draft.valueType}`,
    `默认值：${JSON.stringify(draft.value) ?? 'undefined'}`,
  ];
  if (draft.description) lines.push(`描述：${draft.description}`);
  if (draft.explanation) lines.push('', draft.explanation);
  return lines.join('\n');
}
