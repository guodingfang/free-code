import type { AiStreamDone } from '../stream/types';
import { extractJsonValue, isPlainRecord, pickText } from '../json';
import type { DictEntry } from '@free-code/types';
import type { AiDraftParseResult } from './types';

/** 管理端「数据字典」AI 生成：一次只落一个字典，说明字段为 remark（区别于页面字典的 description） */

const DICT_TYPE_PATTERN = /^[A-Za-z][A-Za-z0-9_-]{0,49}$/;
const MAX_ITEMS = 200;
const MAX_TEXT = 200;

const RULES = [
  '只输出 JSON，不要输出 Markdown 代码围栏或额外说明。',
  '顶层字段：{ dictType, dictTypeName, remark?, items: [{ code, label }], explanation? }。',
  'dictType 用英文小写蛇形编码（如 device_status），只能字母 / 数字 / 下划线 / 连字符且以字母开头，不要与 existingDicts 重复。',
  'dictTypeName 用 2–12 字中文短名；remark 是不超过 40 字的中文说明。',
  'items 的 code 是存储值（英文或数字编码），label 是展示文案（中文）；code 不重复，按业务顺序排列。',
  '一个字典至少给 2 个条目，覆盖该枚举的全部取值。',
  '全部使用简体中文（dictType 与 code 除外）。',
];

const OUTPUT_EXAMPLE = {
  dictType: 'device_status',
  dictTypeName: '设备状态',
  remark: '设备在线情况',
  items: [
    { code: 'online', label: '在线' },
    { code: 'offline', label: '离线' },
  ],
  explanation: '补充设备状态字典',
};

/** 面板预览与「应用到表单」用的字典草稿 */
export interface ModuleDictDraft {
  dictType: string;
  dictTypeName: string;
  remark: string;
  items: DictEntry[];
  explanation: string;
}

export interface ModuleDictContextInput {
  /** 已有字典：用于去重，也让模型了解命名风格 */
  existing?: Array<{ dictType?: string; dictTypeName?: string; remark?: string; itemCount?: number }> | null;
  /** 归属模块名称（模块 ID 由用户在表单里选，模型不参与） */
  modules?: Array<{ name: string }> | null;
  /** 上一版草稿：继续调整时作为当前值发送 */
  current?: ModuleDictDraft | null;
}

function clip(value: string, max = MAX_TEXT): string {
  return value.length > max ? `${value.slice(0, max)}…` : value;
}

function textOf(value: unknown, max = MAX_TEXT): string {
  return typeof value === 'string' ? clip(value.trim(), max) : '';
}

function sanitizeDictType(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^[_-]+|[_-]+$/g, '')
    .slice(0, 50);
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

export function buildModuleDictContext(input: ModuleDictContextInput = {}): Record<string, unknown> {
  return {
    dictSchema: {
      version: 1,
      locale: 'zh-CN',
      scope: 'module',
      rules: RULES,
      outputExample: OUTPUT_EXAMPLE,
    },
    existingDicts: (input.existing || []).slice(0, 40).map((dict) => ({
      dictType: dict.dictType || '',
      ...(dict.dictTypeName ? { dictTypeName: clip(dict.dictTypeName, 50) } : {}),
      ...(dict.remark ? { remark: clip(dict.remark, 60) } : {}),
      ...(dict.itemCount !== undefined ? { itemCount: dict.itemCount } : {}),
    })),
    modules: (input.modules || []).slice(0, 50).map((module) => ({ name: module.name })),
    ...(input.current
      ? {
          currentDict: {
            dictType: input.current.dictType,
            dictTypeName: input.current.dictTypeName,
            ...(input.current.remark ? { remark: input.current.remark } : {}),
            items: input.current.items.map((item) => ({ code: item.code, label: item.label })),
          },
        }
      : {}),
  };
}

/** 兼容 `{ dict }` / `{ dicts: [...] }` / 顶层对象 / 顶层数组四种形状 */
function draftRecordOf(raw: unknown): Record<string, unknown> | null {
  if (Array.isArray(raw)) return isPlainRecord(raw[0]) ? raw[0] : null;
  if (!isPlainRecord(raw)) return null;

  for (const key of ['dict', 'dictionary', 'moduleDict', 'draft']) {
    const nested = raw[key];
    if (isPlainRecord(nested)) return nested;
  }

  const list = [raw.dicts, raw.dictionaries, raw.list].find((value) => Array.isArray(value) && value.length) as
    unknown[] | undefined;
  if (list) return isPlainRecord(list[0]) ? list[0] : null;

  return raw;
}

/** 模型输出一律不可信：编码收敛/去重、条目重建并重新编号 */
export function normalizeModuleDictDraft(raw: unknown, existingTypes?: string[] | null): AiDraftParseResult {
  const record = draftRecordOf(raw);
  if (!record) return { value: null, error: 'AI 结果不是 JSON 对象或数组' };

  const rawType = textOf(record.dictType ?? record.type ?? record.code, 60);
  if (!rawType) return { value: null, error: 'AI 结果里没有字典类型编码' };

  const dictType = sanitizeDictType(rawType);
  if (!dictType || !DICT_TYPE_PATTERN.test(dictType)) {
    return { value: null, error: `AI 返回的字典类型「${rawType}」不合法，请换个描述重试` };
  }

  const existing = new Set((existingTypes || []).filter(Boolean));
  if (existing.has(dictType)) {
    return { value: null, error: `字典类型 ${dictType} 已存在，请直接编辑该字典，或换个需求再生成` };
  }

  const normalized = normalizeItems(record.items ?? record.entries ?? record.options);
  const warnings: string[] = [];
  if (rawType !== dictType) warnings.push(`字典类型已整理为 ${dictType}`);
  if (!normalized.items.length) warnings.push('AI 没有给出有效条目，请在表单里手动补充');
  if (normalized.dropped) warnings.push(`${normalized.dropped} 条条目缺少 code/label 或编码重复，已忽略`);

  const dictTypeName = textOf(record.dictTypeName ?? record.name ?? record.label, 50) || dictType;
  const remark = textOf(record.remark ?? record.description ?? record.note, MAX_TEXT);
  const explanation = pickText(record.explanation, record.reason, record.summary);

  return {
    value: { dictType, dictTypeName, remark, items: normalized.items, explanation },
    ...(warnings.length ? { warnings } : {}),
  };
}

/** 优先结构化 `done.result.schema`，其次正文 JSON；不做事后兜底 */
export function parseModuleDictDraft(done: AiStreamDone, existingTypes?: string[] | null): AiDraftParseResult {
  const attachExplanation = (parsed: AiDraftParseResult) => {
    const draft = parsed.value as ModuleDictDraft | null;
    if (draft && !draft.explanation) draft.explanation = pickText(done.result?.explanation);
    return parsed;
  };

  const structured = done.result?.schema;
  if (structured !== undefined && structured !== null) {
    const parsed = normalizeModuleDictDraft(structured, existingTypes);
    if (parsed.value) return attachExplanation(parsed);
  }

  const text = pickText(done.result?.content, done.content);
  const extracted = extractJsonValue(text);
  if (extracted !== undefined) {
    const parsed = normalizeModuleDictDraft(extracted, existingTypes);
    if (parsed.value) return attachExplanation(parsed);
    return parsed;
  }

  return { value: null, error: 'AI 没有返回可解析的 JSON 字典配置' };
}

export function formatModuleDictPreview(value: unknown): string {
  const draft = value as ModuleDictDraft | null;
  if (!draft?.dictType) return '没有可应用的字典';
  const lines = [
    `类型：${draft.dictType}`,
    `名称：${draft.dictTypeName}`,
    ...(draft.remark ? [`备注：${draft.remark}`] : []),
    `条目（${draft.items.length}）：`,
  ];
  draft.items.slice(0, 30).forEach((item) => lines.push(`  ${item.code}  ${item.label}`));
  if (draft.items.length > 30) lines.push(`  …另有 ${draft.items.length - 30} 项`);
  if (draft.explanation) lines.push('', draft.explanation);
  return lines.join('\n');
}
