import type { AiStreamDone } from '../stream/types';
import { extractJsonValue, isPlainRecord, pickText } from '../json';
import type { ComponentEntryType, CopyValueChange } from '@free-code/types';
import type { AiDraftParseResult } from './types';

const TOP_LEVEL_KEYS = ['text', 'title', 'label', 'content', 'placeholder', 'description', 'subtitle'];
const NESTED_KEYS = [
  { prop: 'formItem', keys: ['label'] },
  { prop: 'formWrap', keys: ['placeholder'] },
];
const MAX_TARGETS = 200;
const MAX_COLUMNS = 80;
const MAX_ITEMS = 200;
const MAX_VALUE = 200;

export interface CopyTarget {
  id: string;
  prop: string;
  key?: string;
  index?: number;
  targetId: string;
  elementType: string;
  elementName: string;
  path: string;
  field?: string;
  current: string;
}

export interface CopyDraftItem extends CopyValueChange {
  targetId: string;
  elementType: string;
  elementName: string;
  path: string;
  current: string;
}

export interface CopyDraft {
  items: CopyDraftItem[];
  explanation?: string;
}

const RULES = [
  '只输出 JSON，不要输出 Markdown 代码围栏或额外说明。',
  'items 每项为 { targetId, value }；targetId 必须原样取自输入 targets，不要自己拼接。',
  'value 是完整替换文本，不要输出 diff、引号包裹或前后缀；不需要改的 target 直接省略。',
  '表单 label 用 2–12 字的名词短语；标题/正文保持原有长度与语气；占位符保留「请输入 / 请选择」句式。',
  '不要改接口字段名、单位与 {{ }} 表达式；同一个页面内同类标签不要重复。',
  '全部使用简体中文；表头优先使用字段名对应的业务术语。',
];

const OUTPUT_EXAMPLE = {
  items: [
    { targetId: 'el_form::props.formItem.label', value: '设备名称' },
    { targetId: 'el_table::columns[1].title', value: '设备名称' },
  ],
  explanation: '统一为设备域命名',
};

function clip(value: string, max = 120): string {
  return value.length > max ? `${value.slice(0, max)}…` : value;
}

function textOf(value: unknown, max: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : undefined;
}

/** 扫描页面上可改写的可见文案；只收白名单字段，避免把数据配置当文案改 */
export function collectCopyTargets(elementsMap: Record<string, ComponentEntryType> | null | undefined): CopyTarget[] {
  const targets: CopyTarget[] = [];

  Object.values(elementsMap || {}).forEach((entry) => {
    if (!entry) return;
    const props = entry.config?.props as Record<string, unknown> | undefined;
    if (!props || typeof props !== 'object' || Array.isArray(props)) return;

    const base = {
      id: entry.id,
      elementType: entry.type,
      elementName: String(entry.name || entry.type),
    };
    const push = (
      prop: string,
      current: string,
      options: { path: string; key?: string; index?: number; field?: string },
    ) => {
      targets.push({
        ...base,
        prop,
        current: clip(current),
        ...options,
        targetId: `${entry.id}::${options.path}`,
      });
    };

    TOP_LEVEL_KEYS.forEach((prop) => {
      if (typeof props[prop] === 'string') push(prop, props[prop] as string, { path: `props.${prop}` });
    });

    NESTED_KEYS.forEach(({ prop, keys }) => {
      const container = props[prop];
      if (!container || typeof container !== 'object' || Array.isArray(container)) return;
      keys.forEach((key) => {
        const value = (container as Record<string, unknown>)[key];
        if (typeof value === 'string') push(prop, value, { path: `props.${prop}.${key}`, key });
      });
    });

    if (Array.isArray(props.columns)) {
      (props.columns as Array<Record<string, unknown>>).slice(0, MAX_COLUMNS).forEach((column, index) => {
        if (!column || typeof column !== 'object') return;
        if (typeof column.field !== 'string' || !column.field.trim()) return;
        if (typeof column.title !== 'string') return;
        push('columns', column.title, { path: `columns[${index}].title`, index, field: column.field });
      });
    }
  });

  return targets.slice(0, MAX_TARGETS);
}

/** 组装请求 context：页面名 + 目标清单（含当前文案，便于「在原文案上润色」） */
export function buildCopyContext(input: { pageName?: string; targets: CopyTarget[] }): Record<string, unknown> {
  return {
    copySchema: {
      version: 1,
      locale: 'zh-CN',
      rules: RULES,
      outputExample: OUTPUT_EXAMPLE,
    },
    pageName: input.pageName || '',
    targets: input.targets.map((target) => ({
      targetId: target.targetId,
      elementId: target.id,
      elementType: target.elementType,
      elementName: target.elementName,
      path: target.path,
      ...(target.field ? { field: target.field } : {}),
      current: target.current,
    })),
  };
}

function targetIdOf(raw: Record<string, unknown>): string {
  const direct = textOf(raw.targetId, 200);
  if (direct) return direct;
  const elementId = textOf(raw.elementId, 100);
  const path = textOf(raw.path, 200);
  return elementId && path ? `${elementId}::${path}` : '';
}

/** 模型输出一律不可信：只认传入的 targetId，未命中的条目全部丢弃 */
export function normalizeCopyDraft(raw: unknown, targets: CopyTarget[]): AiDraftParseResult {
  const record = isPlainRecord(raw) ? raw : Array.isArray(raw) ? { items: raw } : null;
  if (!record) return { value: null, error: 'AI 结果不是 JSON 对象或数组' };

  const rawItems = [record.items, record.copies, record.changes].find(
    (value) => Array.isArray(value) && value.length,
  ) as unknown[] | undefined;
  if (!rawItems?.length) return { value: null, error: 'AI 结果里没有 items 列表' };

  const targetMap = new Map(targets.map((target) => [target.targetId, target]));
  const seen = new Set<string>();
  const unknown = new Set<string>();
  let duplicates = 0;
  const items: CopyDraftItem[] = [];

  rawItems.slice(0, MAX_ITEMS * 2).forEach((rawItem) => {
    if (items.length >= MAX_ITEMS) return;
    if (!isPlainRecord(rawItem)) return;
    const value = textOf(rawItem.value, MAX_VALUE);
    if (!value) return;
    const targetId = targetIdOf(rawItem);
    const target = targetMap.get(targetId);
    if (!target) {
      if (targetId) unknown.add(targetId);
      return;
    }
    if (seen.has(targetId)) {
      duplicates += 1;
      return;
    }
    seen.add(targetId);
    items.push({
      id: target.id,
      prop: target.prop,
      ...(target.key ? { key: target.key } : {}),
      ...(target.index !== undefined ? { index: target.index } : {}),
      value,
      targetId,
      elementType: target.elementType,
      elementName: target.elementName,
      path: target.path,
      current: target.current,
    });
  });

  const warnings: string[] = [];
  if (unknown.size) warnings.push(`${unknown.size} 条结果引用了不存在的目标，已忽略`);
  if (duplicates) warnings.push(`${duplicates} 条重复目标已忽略`);
  if (!items.length) return { value: null, error: 'AI 结果里没有可应用的文案', warnings };

  const explanation = pickText(record.explanation, record.reason, record.summary);
  return { value: { items, ...(explanation ? { explanation } : {}) }, warnings };
}

/** 优先结构化 `done.result.schema`，其次正文 JSON（允许顶层直接给数组） */
export function parseCopyDraft(done: AiStreamDone, targets: CopyTarget[]): AiDraftParseResult {
  const structured = done.result?.schema;
  if (structured !== undefined && structured !== null) {
    const parsed = normalizeCopyDraft(structured, targets);
    if (parsed.value) {
      const draft = parsed.value as CopyDraft;
      if (!draft.explanation) draft.explanation = pickText(done.result?.explanation);
      return parsed;
    }
  }

  const text = pickText(done.result?.content, done.content);
  const extracted = extractJsonValue(text);
  if (extracted !== undefined) {
    const parsed = normalizeCopyDraft(extracted, targets);
    if (parsed.value) {
      const draft = parsed.value as CopyDraft;
      if (!draft.explanation) draft.explanation = pickText(done.result?.explanation);
      return parsed;
    }
    return parsed;
  }

  return { value: null, error: 'AI 没有返回可解析的 JSON 文案列表' };
}

/** 预览：逐条展示「旧 → 新」，比裸 JSON 更容易确认 */
export function formatCopyPreview(value: unknown): string {
  const draft = value as CopyDraft | null;
  const items = draft?.items || [];
  if (!items.length) return draft?.explanation ? `${draft.explanation}\n\n没有文案变更` : '没有文案变更';
  const lines = items
    .slice(0, 60)
    .map((item) => `${item.elementName} · ${item.path}\n  ${item.current || '（空）'} → ${item.value}`);
  if (items.length > 60) lines.push(`…另有 ${items.length - 60} 条`);
  if (draft?.explanation) lines.unshift(draft.explanation, '');
  return lines.join('\n');
}
