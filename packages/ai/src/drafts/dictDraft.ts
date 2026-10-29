import type { AiStreamDone } from '../stream/types';
import { extractJsonValue, isPlainRecord, pickText } from '../json';
import type { DictEntry, PageDictRef } from '@free-code/types';
import type { PageFieldHint } from './pageFields';
import type { AiDraftParseResult } from './types';

const DICT_TYPE_PATTERN = /^[A-Za-z][A-Za-z0-9_-]{0,49}$/;
const MAX_DICTS = 10;
const MAX_ITEMS = 200;
const MAX_TEXT = 200;

const RULES = [
  '只输出 JSON，不要输出 Markdown 代码围栏或额外说明。',
  'dicts 每项为 { dictType, dictTypeName, description?, items: [{ code, label }] }。',
  'dictType 用英文小写蛇形编码（如 device_status），只能字母 / 数字 / 下划线 / 连字符且以字母开头，同一页面不要重复。',
  'dictTypeName 用 2–12 字中文短名；description 不超过 40 字。',
  'items 的 code 是存储值（英文或数字编码），label 是展示文案（中文），code 不重复，按业务顺序排列。',
  '只为确实需要枚举的字段生成字典（状态、类型、级别等）；已存在的字典不要重复输出。',
  '全部使用简体中文（dictType 与 code 除外）。',
];

const OUTPUT_EXAMPLE = {
  dicts: [
    {
      dictType: 'device_status',
      dictTypeName: '设备状态',
      description: '设备在线情况',
      items: [
        { code: 'online', label: '在线' },
        { code: 'offline', label: '离线' },
      ],
    },
  ],
  explanation: '补充设备状态字典',
};

export interface DictDraftItem {
  dict: PageDictRef;
  /** 预览用的一句话摘要 */
  summary: string;
}

export interface DictDraft {
  items: DictDraftItem[];
  explanation?: string;
}

export interface DictContextInput {
  pageName?: string;
  dicts?: PageDictRef[] | null;
  fields?: PageFieldHint[];
}

function clip(value: string, max = MAX_TEXT): string {
  return value.length > max ? `${value.slice(0, max)}…` : value;
}

function textOf(value: unknown, max = MAX_TEXT): string {
  return typeof value === 'string' ? clip(value.trim(), max) : '';
}

/** 组装 context：页面名 + 已有字典 + 已绑定字段 */
export function buildDictContext(input: DictContextInput): Record<string, unknown> {
  return {
    dictSchema: {
      version: 1,
      locale: 'zh-CN',
      rules: RULES,
      outputExample: OUTPUT_EXAMPLE,
    },
    pageName: input.pageName || '',
    existingDicts: (input.dicts || []).slice(0, 40).map((dict) => ({
      dictType: dict.dictType,
      dictTypeName: dict.dictTypeName,
      ...(dict.description ? { description: clip(dict.description, 60) } : {}),
      ...(dict.items !== undefined ? { itemCount: dict.items.length } : {}),
    })),
    fields: (input.fields || []).slice(0, 80).map((field) => ({
      field: field.field,
      ...(field.label ? { label: field.label } : {}),
      elementType: field.elementType,
      elementName: field.elementName,
    })),
  };
}

function normalizeItems(raw: unknown): { items: DictEntry[]; dropped: number } {
  if (!Array.isArray(raw)) return { items: [], dropped: 0 };
  const items: DictEntry[] = [];
  const seen = new Set<string>();
  let dropped = 0;

  raw.slice(0, MAX_ITEMS * 2).forEach((row) => {
    if (!isPlainRecord(row)) {
      dropped += 1;
      return;
    }
    const code = textOf(row.code ?? row.value, 60);
    const label = textOf(row.label ?? row.name, 60);
    if (!code || !label || seen.has(code) || items.length >= MAX_ITEMS) {
      dropped += 1;
      return;
    }
    seen.add(code);
    items.push({ code, label, sort: items.length + 1 });
  });

  return { items, dropped };
}

/** 模型输出一律不可信：编码去重、避开已有字典，条目重建并重新编号 */
export function normalizeDictDraft(raw: unknown, existing: PageDictRef[] | null | undefined): AiDraftParseResult {
  const record = isPlainRecord(raw) ? raw : Array.isArray(raw) ? { dicts: raw } : null;
  if (!record) return { value: null, error: 'AI 结果不是 JSON 对象或数组' };

  const rawDicts = [record.dicts, record.dictionaries, record.list].find(
    (value) => Array.isArray(value) && value.length,
  ) as unknown[] | undefined;
  const list = rawDicts || (textOf(record.dictType, 60) ? [record] : []);
  if (!list.length) return { value: null, error: 'AI 结果里没有 dicts 列表' };

  const existingTypes = new Set((existing || []).map((dict) => dict?.dictType).filter(Boolean) as string[]);
  const seen = new Set<string>();
  let invalidDicts = 0;
  let droppedItems = 0;
  const items: DictDraftItem[] = [];

  list.slice(0, MAX_DICTS * 2).forEach((rawDict) => {
    if (items.length >= MAX_DICTS) return;
    if (!isPlainRecord(rawDict)) {
      invalidDicts += 1;
      return;
    }
    const dictType = textOf(rawDict.dictType ?? rawDict.type, 60);
    const dictTypeName = textOf(rawDict.dictTypeName ?? rawDict.name, 50);
    if (!DICT_TYPE_PATTERN.test(dictType) || !dictTypeName || existingTypes.has(dictType) || seen.has(dictType)) {
      invalidDicts += 1;
      return;
    }
    const normalized = normalizeItems(rawDict.items);
    if (!normalized.items.length) {
      invalidDicts += 1;
      return;
    }
    seen.add(dictType);
    droppedItems += normalized.dropped;

    const description = textOf(rawDict.description, 120);
    const dict: PageDictRef = {
      dictType,
      dictTypeName,
      ...(description ? { description } : {}),
      items: normalized.items,
    };
    items.push({ dict, summary: `${dictTypeName}（${dictType}）${normalized.items.length} 项` });
  });

  const warnings: string[] = [];
  if (invalidDicts) warnings.push(`${invalidDicts} 个字典编码不合法、缺少名称/条目或已存在，已忽略`);
  if (droppedItems) warnings.push(`${droppedItems} 条条目缺少 code/label 或编码重复，已忽略`);
  if (!items.length) return { value: null, error: 'AI 没有返回可新增的字典', warnings };

  const explanation = pickText(record.explanation, record.reason, record.summary);
  return { value: { items, ...(explanation ? { explanation } : {}) }, warnings };
}

/** 优先结构化 `done.result.schema`，其次正文 JSON（允许顶层直接给数组）；不做事后兜底 */
export function parseDictDraft(done: AiStreamDone, existing: PageDictRef[] | null | undefined): AiDraftParseResult {
  const structured = done.result?.schema;
  if (structured !== undefined && structured !== null) {
    const parsed = normalizeDictDraft(structured, existing);
    if (parsed.value) {
      const draft = parsed.value as DictDraft;
      if (!draft.explanation) draft.explanation = pickText(done.result?.explanation);
      return parsed;
    }
  }

  const text = pickText(done.result?.content, done.content);
  const extracted = extractJsonValue(text);
  if (extracted !== undefined) {
    const parsed = normalizeDictDraft(extracted, existing);
    if (parsed.value) {
      const draft = parsed.value as DictDraft;
      if (!draft.explanation) draft.explanation = pickText(done.result?.explanation);
      return parsed;
    }
    return parsed;
  }

  return { value: null, error: 'AI 没有返回可解析的 JSON 字典列表' };
}

export function formatDictPreview(value: unknown): string {
  const draft = value as DictDraft | null;
  const items = draft?.items || [];
  if (!items.length) return draft?.explanation ? `${draft.explanation}\n\n没有可新增的字典` : '没有可新增的字典';

  const lines: string[] = [];
  items.forEach((item, index) => {
    const entries = item.dict.items || [];
    lines.push(`${index + 1}. ${item.dict.dictTypeName}（${item.dict.dictType}）· ${entries.length} 项`);
    entries.slice(0, 20).forEach((entry) => lines.push(`   ${entry.code}  ${entry.label}`));
    if (entries.length > 20) lines.push(`   …另有 ${entries.length - 20} 项`);
  });
  if (draft?.explanation) lines.unshift(draft.explanation, '');
  return lines.join('\n');
}
