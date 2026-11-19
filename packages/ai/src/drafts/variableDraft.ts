import type { AiStreamDone } from '../stream/types';
import { extractJsonValue, isPlainRecord, parseJsonText, pickText } from '../json';
import type { ModuleVariableType, PageVariable } from '@free-code/types';

/** 页面变量比模块变量多一个数组形态（PageVariable.type 是 any，只在页面侧落库） */
type VariableValueType = ModuleVariableType | 'array';
import type { PageFieldHint } from './pageFields';
import type { AiDraftParseResult } from './types';

const VARIABLE_TYPES: VariableValueType[] = ['string', 'number', 'boolean', 'object', 'array'];
const MAX_VARIABLES = 30;
const NAME_PATTERN = /^[A-Za-z_][A-Za-z0-9_]{0,39}$/;
const UNSAFE_NAMES = new Set(['__proto__', 'constructor', 'prototype']);
const MAX_DESCRIPTION = 100;
const MAX_TEXT = 200;

const RULES = [
  '只输出 JSON，不要输出 Markdown 代码围栏或额外说明。',
  'variables 每项为 { name, type, defaultValue?, description? }。',
  'name 用英文小驼峰或下划线命名，只能字母 / 数字 / 下划线且不以数字开头，同一页面不要重复。',
  'type 只能是 string / number / boolean / object / array；查询条件等表单聚合用 object，多选 / 列表值用 array。',
  'defaultValue 必须与 type 匹配：object 给对象字面量、array 给数组字面量（都不要给 JSON 字符串），number 给数字，boolean 给 true/false。',
  '只生成页面确实会用到的变量（对应 fields 里的字段或查询条件），不要臆造；已存在的变量不要重复输出。',
  'description 用不超过 20 字说明用途。',
  '全部使用简体中文。',
];

const OUTPUT_EXAMPLE = {
  variables: [
    { name: 'keyword', type: 'string', defaultValue: '', description: '搜索关键词' },
    {
      name: 'searchParams',
      type: 'object',
      defaultValue: { keyword: '', page: 1, size: 20 },
      description: '查询条件',
    },
  ],
  explanation: '为列表页补充查询条件变量',
};

export interface VariableDraftItem {
  variable: PageVariable;
  /** 预览用的一句话摘要 */
  summary: string;
}

export interface VariableDraft {
  items: VariableDraftItem[];
  explanation?: string;
}

export interface VariableContextInput {
  pageName?: string;
  variables?: PageVariable[] | null;
  fields?: PageFieldHint[];
}

function clip(value: string, max = MAX_TEXT): string {
  return value.length > max ? `${value.slice(0, max)}…` : value;
}

function textOf(value: unknown, max = MAX_TEXT): string {
  return typeof value === 'string' ? clip(value.trim(), max) : '';
}

function coerceDefault(value: unknown, type: VariableValueType): any {
  if (type === 'number') {
    const num = typeof value === 'number' ? value : Number(String(value ?? ''));
    return Number.isFinite(num) ? num : 0;
  }
  if (type === 'boolean') return value === true || value === 'true' || value === 1 || value === '1';
  if (type === 'object') {
    if (isPlainRecord(value)) return value;
    if (typeof value === 'string' && value.trim()) {
      const parsed = parseJsonText(value);
      if (isPlainRecord(parsed)) return parsed;
    }
    return {};
  }
  if (type === 'array') {
    if (Array.isArray(value)) return value;
    if (typeof value === 'string' && value.trim()) {
      const parsed = parseJsonText(value);
      if (Array.isArray(parsed)) return parsed;
    }
    return [];
  }
  if (value === undefined || value === null) return '';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

export function buildVariableContext(input: VariableContextInput): Record<string, unknown> {
  return {
    variableSchema: {
      version: 1,
      locale: 'zh-CN',
      rules: RULES,
      outputExample: OUTPUT_EXAMPLE,
      variableTypes: VARIABLE_TYPES,
    },
    pageName: input.pageName || '',
    existingVariables: (input.variables || []).slice(0, 60).map((variable) => ({
      name: variable.name,
      type: variable.type || 'string',
      ...(variable.description ? { description: clip(variable.description, 60) } : {}),
      ...(variable.defaultValue !== undefined && variable.defaultValue !== null
        ? { defaultValue: clip(JSON.stringify(variable.defaultValue) ?? '', 120) }
        : {}),
    })),
    fields: (input.fields || []).slice(0, 80).map((field) => ({
      field: field.field,
      ...(field.label ? { label: field.label } : {}),
      elementType: field.elementType,
      elementName: field.elementName,
    })),
  };
}

/** 模型输出一律不可信：变量名去重、避开已有变量，默认值按类型重建 */
export function normalizeVariableDraft(raw: unknown, existing: PageVariable[] | null | undefined): AiDraftParseResult {
  const record = isPlainRecord(raw) ? raw : Array.isArray(raw) ? { variables: raw } : null;
  if (!record) return { value: null, error: 'AI 结果不是 JSON 对象或数组' };

  const rawItems = [record.variables, record.items, record.list].find(
    (value) => Array.isArray(value) && value.length,
  ) as unknown[] | undefined;
  if (!rawItems?.length) return { value: null, error: 'AI 结果里没有 variables 列表' };

  const existingNames = new Set((existing || []).map((variable) => variable?.name).filter(Boolean) as string[]);
  const seen = new Set<string>();
  let invalidNames = 0;
  let typeFallbacks = 0;
  const items: VariableDraftItem[] = [];

  rawItems.slice(0, MAX_VARIABLES * 2).forEach((rawItem) => {
    if (items.length >= MAX_VARIABLES) return;
    if (!isPlainRecord(rawItem)) return;
    const name = textOf(rawItem.name, 60);
    if (!NAME_PATTERN.test(name) || UNSAFE_NAMES.has(name) || existingNames.has(name) || seen.has(name)) {
      invalidNames += 1;
      return;
    }
    seen.add(name);

    const rawType = textOf(rawItem.type, 20) as VariableValueType;
    const type = VARIABLE_TYPES.includes(rawType) ? rawType : 'string';
    if (rawType && !VARIABLE_TYPES.includes(rawType)) typeFallbacks += 1;

    const variable: PageVariable = {
      name,
      type,
      defaultValue: coerceDefault(rawItem.defaultValue ?? rawItem.default, type),
      description: textOf(rawItem.description, MAX_DESCRIPTION),
    };
    items.push({
      variable,
      summary: `${variable.name}（${variable.type}）${variable.description ? `：${variable.description}` : ''}`,
    });
  });

  const warnings: string[] = [];
  if (invalidNames) warnings.push(`${invalidNames} 个变量名为空、不合法或已存在，已忽略`);
  if (typeFallbacks)
    warnings.push(`${typeFallbacks} 个变量类型不在 string/number/boolean/object/array 内，已按 string 处理`);
  if (!items.length) return { value: null, error: 'AI 没有返回可新增的变量', warnings };

  const explanation = pickText(record.explanation, record.reason, record.summary);
  return { value: { items, ...(explanation ? { explanation } : {}) }, warnings };
}

/** 优先结构化 `done.result.schema`，其次正文 JSON（允许顶层直接给数组）；不做事后兜底 */
export function parseVariableDraft(
  done: AiStreamDone,
  existing: PageVariable[] | null | undefined,
): AiDraftParseResult {
  const structured = done.result?.schema;
  if (structured !== undefined && structured !== null) {
    const parsed = normalizeVariableDraft(structured, existing);
    if (parsed.value) {
      const draft = parsed.value as VariableDraft;
      if (!draft.explanation) draft.explanation = pickText(done.result?.explanation);
      return parsed;
    }
  }

  const text = pickText(done.result?.content, done.content);
  const extracted = extractJsonValue(text);
  if (extracted !== undefined) {
    const parsed = normalizeVariableDraft(extracted, existing);
    if (parsed.value) {
      const draft = parsed.value as VariableDraft;
      if (!draft.explanation) draft.explanation = pickText(done.result?.explanation);
      return parsed;
    }
    return parsed;
  }

  return { value: null, error: 'AI 没有返回可解析的 JSON 变量列表' };
}

export function formatVariablePreview(value: unknown): string {
  const draft = value as VariableDraft | null;
  const items = draft?.items || [];
  if (!items.length) return draft?.explanation ? `${draft.explanation}\n\n没有可新增的变量` : '没有可新增的变量';
  const lines = items.map((item, index) => {
    const { variable } = item;
    const defaultValue = JSON.stringify(variable.defaultValue) ?? 'undefined';
    const description = variable.description ? ` · ${variable.description}` : '';
    return `${index + 1}. ${variable.name}（${variable.type}）默认值 ${defaultValue}${description}`;
  });
  if (draft?.explanation) lines.unshift(draft.explanation, '');
  return lines.join('\n');
}
