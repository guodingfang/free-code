import type { AiStreamDone } from '../stream/types';
import { extractJsonRecord, isPlainRecord, pickText } from '../json';
import type { ApiContract, ContractField } from '@free-code/types';
import type { AiDraftParseResult } from './types';

const MAX_PATHS = 200;
const MAX_DEPTH = 6;
const MAX_NOTES = 200;
const MAX_DESCRIPTION = 60;
const MAX_SAMPLE_TEXT = 4000;

const RULES = [
  '只输出 JSON，不要输出 Markdown 代码围栏或额外说明。',
  'notes 每项为 { path, description, enum? }；path 必须原样取自输入 paths，不要自己造路径。',
  'description 是字段的中文业务含义，2–12 字，可带单位（如「温度(℃)」）；不要写「字段」「数据」这类空话。',
  'enum 只在样例值能证明取值有限时给出（最多 20 项），否则省略。',
  '不要新增、删除或改名任何字段；不要输出类型与示例。',
  'pagination 仅在明显是分页响应（列表 + 总数）时给出 { listField, totalField }，字段名取自 paths。',
  '全部使用简体中文（path 与枚举值除外）。',
];

const OUTPUT_EXAMPLE = {
  notes: [
    { path: 'list[].deviceName', description: '设备名称' },
    { path: 'list[].status', description: '设备状态', enum: ['online', 'offline'] },
    { path: 'total', description: '总条数' },
  ],
  pagination: { listField: 'list', totalField: 'total' },
  explanation: '按样例值补中文含义',
};

export interface ContractNote {
  path: string;
  description: string;
  enum?: unknown[];
}

export interface ContractNoteDraft {
  notes: ContractNote[];
  pagination?: { listField?: string; totalField?: string };
  explanation?: string;
}

export interface ContractPathEntry {
  path: string;
  type: ContractField['type'];
  description?: string;
}

export interface ContractContextInput {
  pageName?: string;
  api?: { name?: string; method?: string; url?: string; description?: string } | null;
  contract?: ApiContract | null;
  /** 响应样例（result.data 解包后） */
  sample?: unknown;
}

/** 契约字段树 → 可被模型引用的路径清单；数组元素用 `[]` 标记 */
export function collectContractPaths(
  fields: ContractField[] | null | undefined,
  prefix = '',
  depth = 0,
  out: ContractPathEntry[] = [],
): ContractPathEntry[] {
  if (!fields?.length || depth >= MAX_DEPTH) return out;
  fields.forEach((field) => {
    if (out.length >= MAX_PATHS) return;
    const name = String(field?.name || '').trim();
    if (!name) return;
    const path = prefix ? `${prefix}.${name}` : name;
    out.push({
      path,
      type: field.type,
      ...(field.description ? { description: field.description } : {}),
    });
    if (field.type === 'object' && field.properties?.length) {
      collectContractPaths(field.properties, path, depth + 1, out);
    } else if (field.type === 'array' && field.items?.type === 'object' && field.items.properties?.length) {
      collectContractPaths(field.items.properties, `${path}[]`, depth + 1, out);
    }
  });
  return out;
}

/** 按路径定位字段节点：`list[].deviceName` 经数组元素下钻，末段必须是字段本身 */
export function resolveContractPath(fields: ContractField[] | null | undefined, path: string): ContractField | null {
  const segments = String(path || '').split('.');
  let currentList: ContractField[] | undefined = fields ?? undefined;
  let node: ContractField | null = null;

  for (const segment of segments) {
    if (!currentList) return null;
    const isArrayMarker = segment.endsWith('[]');
    const name = isArrayMarker ? segment.slice(0, -2) : segment;
    const found = currentList.find((field) => field.name === name);
    if (!found) return null;
    node = found;
    if (isArrayMarker) {
      if (found.type !== 'array' || found.items?.type !== 'object') return null;
      currentList = found.items.properties;
    } else if (found.type === 'object') {
      currentList = found.properties;
    } else {
      currentList = undefined;
    }
  }
  return node;
}

function clip(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, max)}…` : value;
}

function textOf(value: unknown, max: number): string {
  return typeof value === 'string' ? clip(value.trim(), max) : '';
}

function sampleTextOf(sample: unknown): string | undefined {
  if (sample === undefined || sample === null) return undefined;
  try {
    const text = JSON.stringify(sample);
    if (!text) return undefined;
    return clip(text, MAX_SAMPLE_TEXT);
  } catch {
    return undefined;
  }
}

/** 组装 context：接口信息 + 契约路径清单 + 响应样例 */
export function buildContractContext(input: ContractContextInput): Record<string, unknown> {
  const contract = input.contract || null;
  const sampleText = sampleTextOf(input.sample);
  return {
    contractSchema: {
      version: 1,
      locale: 'zh-CN',
      rules: RULES,
      outputExample: OUTPUT_EXAMPLE,
    },
    pageName: input.pageName || '',
    api: {
      name: input.api?.name || '',
      method: input.api?.method || '',
      url: input.api?.url || '',
      ...(input.api?.description ? { description: clip(input.api.description, 200) } : {}),
    },
    responseIsArray: contract?.responseIsArray === true,
    ...(contract?.pagination ? { pagination: contract.pagination } : {}),
    paths: collectContractPaths(contract?.responseData),
    ...(sampleText ? { sample: sampleText } : {}),
  };
}

function normalizeEnum(raw: unknown): unknown[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const values = raw
    .filter((item) => item === null || ['string', 'number', 'boolean'].includes(typeof item))
    .slice(0, 20);
  return values.length ? values : undefined;
}

/**
 * 模型输出一律不可信：path 必须命中现有契约、只补空缺描述（已有描述不覆盖），
 * 分页指针必须能在顶层字段里找到。
 */
export function normalizeContractNotes(raw: unknown, contract: ApiContract | null | undefined): AiDraftParseResult {
  if (!isPlainRecord(raw)) return { value: null, error: 'AI 结果不是 JSON 对象' };
  const rawNotes = [raw.notes, raw.fields, raw.items].find((value) => Array.isArray(value) && value.length) as
    unknown[] | undefined;
  if (!rawNotes?.length) return { value: null, error: 'AI 结果里没有 notes 列表' };

  const fields = contract?.responseData;
  const seen = new Set<string>();
  let unknownPaths = 0;
  let unchanged = 0;
  const notes: ContractNote[] = [];

  rawNotes.slice(0, MAX_NOTES * 2).forEach((rawNote) => {
    if (notes.length >= MAX_NOTES) return;
    if (!isPlainRecord(rawNote)) return;
    const path = textOf(rawNote.path, 200);
    const description = textOf(rawNote.description, MAX_DESCRIPTION);
    if (!path || !description) return;
    const node = resolveContractPath(fields, path);
    if (!node) {
      unknownPaths += 1;
      return;
    }
    if (node.description?.trim() || seen.has(path)) {
      unchanged += 1;
      return;
    }
    seen.add(path);
    const enumValues = normalizeEnum(rawNote.enum);
    notes.push({ path, description, ...(enumValues ? { enum: enumValues } : {}) });
  });

  const warnings: string[] = [];
  if (unknownPaths) warnings.push(`${unknownPaths} 条结果引用了不存在的字段路径，已忽略`);
  if (unchanged) warnings.push(`${unchanged} 条字段已有描述或重复，已忽略`);

  let pagination: ContractNoteDraft['pagination'];
  if (isPlainRecord(raw.pagination) && !contract?.pagination?.listField && contract?.responseIsArray !== true) {
    const listField = textOf(raw.pagination.listField, 100);
    const totalField = textOf(raw.pagination.totalField, 100);
    const rootNames = new Set((fields || []).map((field) => field.name));
    if (listField && rootNames.has(listField) && (!totalField || rootNames.has(totalField))) {
      pagination = { listField, ...(totalField ? { totalField } : {}) };
    }
  }

  if (!notes.length && !pagination) {
    return { value: null, error: 'AI 没有返回可补充的字段描述', warnings };
  }

  const explanation = pickText(raw.explanation, raw.reason, raw.summary);
  return {
    value: { notes, ...(pagination ? { pagination } : {}), ...(explanation ? { explanation } : {}) },
    warnings,
  };
}

/** 优先结构化 `done.result.schema`，其次正文 JSON；契约补全不做事后兜底 */
export function parseContractNotes(done: AiStreamDone, contract: ApiContract | null | undefined): AiDraftParseResult {
  const structured = done.result?.schema;
  if (structured !== undefined && structured !== null) {
    const parsed = normalizeContractNotes(structured, contract);
    if (parsed.value) {
      const draft = parsed.value as ContractNoteDraft;
      if (!draft.explanation) draft.explanation = pickText(done.result?.explanation);
      return parsed;
    }
  }

  const text = pickText(done.result?.content, done.content);
  const extracted = extractJsonRecord(text);
  if (extracted) {
    const parsed = normalizeContractNotes(extracted, contract);
    if (parsed.value) {
      const draft = parsed.value as ContractNoteDraft;
      if (!draft.explanation) draft.explanation = pickText(done.result?.explanation);
      return parsed;
    }
    return parsed;
  }

  return { value: null, error: 'AI 没有返回可解析的 JSON 字段描述' };
}

/** 把描述合并进契约（不改结构、不覆盖已有描述），整份契约作为一次草稿更新 */
export function applyContractNotes(
  contract: ApiContract | null | undefined,
  draft: unknown,
): { contract: ApiContract | null; applied: number } {
  const notes = (draft as ContractNoteDraft | null)?.notes || [];
  const pagination = (draft as ContractNoteDraft | null)?.pagination;
  if (!contract?.responseData?.length) return { contract: contract ?? null, applied: 0 };

  const next: ApiContract = JSON.parse(JSON.stringify(contract));
  let applied = 0;

  notes.forEach((note) => {
    const node = resolveContractPath(next.responseData, note.path);
    if (!node) return;
    let changed = false;
    if (note.description && !node.description?.trim()) {
      node.description = note.description;
      changed = true;
    }
    if (note.enum?.length && !node.enum?.length) {
      node.enum = note.enum.slice();
      changed = true;
    }
    if (changed) applied += 1;
  });

  if (pagination?.listField && !next.pagination?.listField) {
    next.pagination = { ...(next.pagination || {}), ...pagination };
    applied += 1;
  }

  if (!applied) return { contract, applied: 0 };
  next.updatedAt = new Date().toISOString();
  return { contract: next, applied };
}

export function formatContractNotesPreview(value: unknown): string {
  const draft = value as ContractNoteDraft | null;
  const notes = draft?.notes || [];
  const lines = notes.slice(0, 60).map((note) => `${note.path} → ${note.description}`);
  if (notes.length > 60) lines.push(`…另有 ${notes.length - 60} 条`);
  if (draft?.pagination?.listField) {
    lines.push(`分页：${draft.pagination.listField} / ${draft.pagination.totalField || '（无总数）'}`);
  }
  if (!lines.length) return draft?.explanation ? `${draft.explanation}\n\n没有可补充的字段` : '没有可补充的字段';
  if (draft?.explanation) lines.unshift(draft.explanation, '');
  return lines.join('\n');
}
