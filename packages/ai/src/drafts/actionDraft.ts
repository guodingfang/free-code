import type { AiStreamDone } from '../stream/types';
import { extractJsonRecord, isPlainRecord, pickText } from '../json';
import type { Action, ActionType, ApiDefinition, PageVariable } from '@free-code/types';
import type { AiDraftParseResult } from './types';

const ACTION_TYPES: ActionType[] = ['callApi', 'refresh', 'message', 'resetVariable'];
const MESSAGE_TYPES = ['success', 'info', 'warning', 'error'];
const MAX_ACTIONS = 20;
const MAX_APIS = 60;
const MAX_VARIABLES = 50;
const MAX_ARGS = 30;
const MAX_PATHS = 20;
const MAX_SPREAD_ARGS = 5;
const MAX_TEXT = 200;

const RULES = [
  '只输出 JSON，不要输出 Markdown 代码围栏或额外说明。',
  'actions 按执行顺序排列；type 只能是 callApi / refresh / message / resetVariable。',
  'callApi 的 params 为 { apiId, args? }：apiId 必须原样取自输入 apis，args 只写本次事件需要覆盖的参数。',
  'refresh 的 params 为 { apiId }，用于刷新已挂载的数据源；不要用 callApi 代替刷新。',
  'message 的 params 为 { type, content }：type 取 success / info / warning / error，content 不超过 20 字且说清结果。',
  'resetVariable 的 params 为 { paths }：路径必须是输入 variables 里的变量名或其属性（如 searchParams.size）。',
  '不要臆造页面里不存在的接口、变量或参数；查不到可用接口时宁可少给动作。',
  '典型顺序：先调用接口拿到数据，再提示结果；需要清空查询条件时先重置变量再调用接口。',
  '全部使用简体中文。',
];

const OUTPUT_EXAMPLE = {
  actions: [
    { type: 'resetVariable', params: { paths: ['searchParams'] } },
    { type: 'callApi', params: { apiId: 'api_1', args: { page: 1 } } },
    { type: 'message', params: { type: 'success', content: '查询完成' } },
  ],
  explanation: '重置查询条件后重新加载列表，并提示查询成功',
};

export interface ActionDraftItem {
  action: Action;
  /** 预览用的一句话摘要 */
  summary: string;
}

export interface ActionDraft {
  items: ActionDraftItem[];
  explanation?: string;
}

export interface ActionContextInput {
  element: { id: string; type: string; name?: string } | null;
  event: { eventName: string; label: string };
  currentActions?: Action[];
  apis?: Record<string, ApiDefinition> | null;
  variables?: PageVariable[];
}

function clip(value: string, max = MAX_TEXT): string {
  return value.length > max ? `${value.slice(0, max)}…` : value;
}

function textOf(value: unknown, max = MAX_TEXT): string {
  return typeof value === 'string' ? clip(value.trim(), max) : '';
}

function isPrimitive(value: unknown): value is string | number | boolean {
  return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean';
}

function summarize(action: Action, apiName: (apiId: string) => string): string {
  const params = action.params || {};
  if (action.type === 'callApi') return `调用接口「${apiName(String(params.apiId || ''))}」`;
  if (action.type === 'refresh') return `刷新接口「${apiName(String(params.apiId || ''))}」`;
  if (action.type === 'message') return `提示（${params.type || 'success'}）：${params.content || ''}`;
  const paths = Array.isArray(params.paths) ? params.paths : [];
  return `重置变量 ${paths.join('、') || '（未指定）'}`;
}

/** 组装 context：组件 / 事件 / 当前动作链 + 可用的接口与变量 */
export function buildActionContext(input: ActionContextInput): Record<string, unknown> {
  const apis = input.apis || {};
  const apiList = Object.entries(apis)
    .slice(0, MAX_APIS)
    .map(([apiId, definition]) => {
      const requestArgs = definition?.requestArgs ?? definition?.autoLoadParams;
      const args = requestArgs?.args;
      return {
        apiId,
        name: definition?.name || apiId,
        method: definition?.method || 'GET',
        url: clip(definition?.url || '', 200),
        ...(definition?.description ? { description: clip(definition.description, 120) } : {}),
        ...(args && typeof args === 'object'
          ? {
              args: Object.entries(args)
                .slice(0, 20)
                .map(([key, value]) => ({ key: clip(key, 60), value: clip(String(value ?? ''), 80) })),
            }
          : {}),
      };
    });

  const currentActions = (input.currentActions || []).slice(0, MAX_ACTIONS).map((action) => ({
    type: action.type,
    params: JSON.parse(JSON.stringify(action.params || {})),
  }));

  return {
    actionSchema: {
      version: 1,
      locale: 'zh-CN',
      rules: RULES,
      outputExample: OUTPUT_EXAMPLE,
      actionTypes: ACTION_TYPES,
    },
    element: input.element ? { id: input.element.id, type: input.element.type, name: input.element.name || '' } : null,
    event: { eventName: input.event.eventName, label: input.event.label },
    currentActions,
    apis: apiList,
    variables: (input.variables || []).slice(0, MAX_VARIABLES).map((variable) => ({
      name: variable.name,
      type: variable.type || '',
      ...(variable.description ? { description: clip(variable.description, 100) } : {}),
      ...(variable.defaultValue !== undefined && variable.defaultValue !== null
        ? { defaultValue: clip(JSON.stringify(variable.defaultValue), 120) }
        : {}),
    })),
  };
}

function normalizeArgs(raw: unknown): Record<string, string | number | boolean> {
  const args: Record<string, string | number | boolean> = {};
  if (!isPlainRecord(raw)) return args;
  Object.entries(raw)
    .slice(0, MAX_ARGS)
    .forEach(([key, value]) => {
      if (!/^[\w.-]{1,60}$/.test(key) || !isPrimitive(value)) return;
      args[key] = typeof value === 'string' ? clip(value) : value;
    });
  return args;
}

function normalizeArgModes(raw: unknown, args: Record<string, unknown>): Record<string, 'query' | 'body'> {
  const modes: Record<string, 'query' | 'body'> = {};
  if (!isPlainRecord(raw)) return modes;
  Object.entries(raw).forEach(([key, mode]) => {
    if (args[key] === undefined) return;
    if (mode === 'query' || mode === 'body') modes[key] = mode;
  });
  return modes;
}

function normalizeSpreadArgs(
  raw: unknown,
): Array<{ value: string | Record<string, unknown>; mode?: 'query' | 'body' }> {
  if (!Array.isArray(raw)) return [];
  const list: Array<{ value: string | Record<string, unknown>; mode?: 'query' | 'body' }> = [];
  raw.slice(0, MAX_SPREAD_ARGS).forEach((item) => {
    if (!isPlainRecord(item)) return;
    const mode = item.mode === 'query' || item.mode === 'body' ? item.mode : undefined;
    if (typeof item.value === 'string' && item.value.trim()) {
      list.push(mode ? { value: clip(item.value.trim()), mode } : { value: clip(item.value.trim()) });
    } else if (isPlainRecord(item.value)) {
      list.push(mode ? { value: item.value, mode } : { value: item.value });
    }
  });
  return list;
}

function normalizeCallApi(params: unknown, apiIds: Set<string>): Record<string, any> | null {
  if (!isPlainRecord(params)) return null;
  const apiId = textOf(params.apiId ?? params.api, 100);
  if (!apiId || !apiIds.has(apiId)) return null;
  const normalized: Record<string, any> = { apiId };
  const args = normalizeArgs(params.args);
  if (Object.keys(args).length) normalized.args = args;
  const argModes = normalizeArgModes(params.argModes, args);
  if (Object.keys(argModes).length) normalized.argModes = argModes;
  const spreadArgs = normalizeSpreadArgs(params.spreadArgs);
  if (spreadArgs.length) normalized.spreadArgs = spreadArgs;
  return normalized;
}

/** 与运行时同口径：去重，并丢掉被祖先覆盖的后代路径 */
function normalizePaths(raw: unknown, variableNames: Set<string>): string[] {
  if (!Array.isArray(raw)) return [];
  const paths = Array.from(
    new Set(
      raw
        .slice(0, MAX_PATHS * 2)
        .map((path) => textOf(path, 120))
        .filter(Boolean),
    ),
  ).filter((path) => variableNames.has(path.split('.')[0]));
  return paths
    .filter((path) => !paths.some((other) => other !== path && path.startsWith(`${other}.`)))
    .slice(0, MAX_PATHS);
}

function normalizeActionItem(raw: unknown, apiIds: Set<string>, variableNames: Set<string>): Action | null {
  if (!isPlainRecord(raw)) return null;
  const type = textOf(raw.type, 40) as ActionType;
  if (!ACTION_TYPES.includes(type)) return null;
  const params = raw.params;

  if (type === 'callApi') {
    const normalized = normalizeCallApi(params, apiIds);
    return normalized ? { type, params: normalized } : null;
  }
  if (type === 'refresh') {
    if (!isPlainRecord(params)) return null;
    const apiId = textOf(params.apiId ?? params.api, 100);
    return apiId && apiIds.has(apiId) ? { type, params: { apiId } } : null;
  }
  if (type === 'message') {
    if (!isPlainRecord(params)) return null;
    const content = textOf(params.content, MAX_TEXT);
    if (!content) return null;
    const messageType = MESSAGE_TYPES.includes(String(params.type)) ? String(params.type) : 'success';
    return { type, params: { type: messageType, content } };
  }
  if (!isPlainRecord(params)) return null;
  const paths = normalizePaths(params.paths ?? (params.path ? [params.path] : []), variableNames);
  return paths.length ? { type, params: { paths } } : null;
}

/** 模型输出一律不可信：接口 / 变量必须能对上页面，参数按运行时形状重建 */
export function normalizeActionDraft(
  raw: unknown,
  apis: Record<string, { name?: string } | undefined> | null | undefined,
  variables: PageVariable[] | null | undefined,
): AiDraftParseResult {
  const record = isPlainRecord(raw) ? raw : Array.isArray(raw) ? { actions: raw } : null;
  if (!record) return { value: null, error: 'AI 结果不是 JSON 对象或数组' };

  const rawActions = [record.actions, record.steps, record.chain].find(
    (value) => Array.isArray(value) && value.length,
  ) as unknown[] | undefined;
  if (!rawActions?.length) return { value: null, error: 'AI 结果里没有 actions 列表' };

  const apiIds = new Set(Object.keys(apis || {}));
  const apiName = (apiId: string) => String(apis?.[apiId]?.name || apiId);
  const variableNames = new Set((variables || []).map((variable) => variable?.name).filter(Boolean) as string[]);

  let dropped = 0;
  const items: ActionDraftItem[] = [];
  rawActions.slice(0, MAX_ACTIONS * 2).forEach((rawAction) => {
    if (items.length >= MAX_ACTIONS) return;
    const action = normalizeActionItem(rawAction, apiIds, variableNames);
    if (!action) {
      dropped += 1;
      return;
    }
    if (isPlainRecord(rawAction) && rawAction.continueOnError === true) action.continueOnError = true;
    items.push({ action, summary: summarize(action, apiName) });
  });

  const warnings = dropped ? [`${dropped} 个动作引用了不存在的接口 / 变量或缺少必填内容，已忽略`] : [];
  if (!items.length) return { value: null, error: 'AI 没有返回可执行的动作', warnings };

  const explanation = pickText(record.explanation, record.reason, record.summary);
  return { value: { items, ...(explanation ? { explanation } : {}) }, warnings };
}

/** 优先结构化 `done.result.schema`，其次正文 JSON；动作链不做事后兜底 */
export function parseActionDraft(
  done: AiStreamDone,
  apis: Record<string, { name?: string } | undefined> | null | undefined,
  variables: PageVariable[] | null | undefined,
): AiDraftParseResult {
  const structured = done.result?.schema;
  if (structured !== undefined && structured !== null) {
    const parsed = normalizeActionDraft(structured, apis, variables);
    if (parsed.value) {
      const draft = parsed.value as ActionDraft;
      if (!draft.explanation) draft.explanation = pickText(done.result?.explanation);
      return parsed;
    }
  }

  const text = pickText(done.result?.content, done.content);
  const extracted = extractJsonRecord(text);
  if (extracted) {
    const parsed = normalizeActionDraft(extracted, apis, variables);
    if (parsed.value) {
      const draft = parsed.value as ActionDraft;
      if (!draft.explanation) draft.explanation = pickText(done.result?.explanation);
      return parsed;
    }
    return parsed;
  }

  return { value: null, error: 'AI 没有返回可解析的 JSON 动作链' };
}

export function formatActionPreview(value: unknown): string {
  const draft = value as ActionDraft | null;
  const items = draft?.items || [];
  if (!items.length) return draft?.explanation ? `${draft.explanation}\n\n没有可应用的动作` : '没有可应用的动作';
  const lines = items.map((item, index) => `${index + 1}. ${item.summary}`);
  if (draft?.explanation) lines.unshift(draft.explanation, '');
  return lines.join('\n');
}
