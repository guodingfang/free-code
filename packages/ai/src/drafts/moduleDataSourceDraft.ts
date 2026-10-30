import type { AiStreamDone } from '../stream/types';
import { extractJsonValue, isPlainRecord, pickText } from '../json';
import type { ApiSourceType } from '@free-code/types';
import type { AiDraftParseResult } from './types';

/**
 * 管理端「数据源」AI 生成：对应数据源表单字段（区别于 apiDraft 的页面 ApiDefinition）；
 * 兼容 api_generate 的 `{ api }` 形状与 requestArgs 数组，输出按不可信数据处理。
 */

const METHODS = ['GET', 'POST', 'PUT', 'DELETE'] as const;
export type ModuleDataSourceMethod = (typeof METHODS)[number];

const SOURCE_TYPES: ApiSourceType[] = ['api', 'static', 'expression', 'database'];

const SOURCE_TYPE_LABELS: Record<ApiSourceType, string> = {
  api: 'HTTP 接口',
  static: '静态数据',
  expression: '自定义表达式',
  database: 'SQL 数据库',
};

const CODE_PATTERN = /^[A-Za-z][A-Za-z0-9_-]{0,49}$/;
const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const MAX_TEXT = 2000;

const RULES = [
  '只输出 JSON，不要输出 Markdown 代码围栏或额外说明。',
  '顶层字段只允许：code / name / description / sourceType / autoLoad / url / method / params / body / mockData / result / data / expression / connection / sql / explanation。',
  'sourceType 取 api / static / expression / database，默认 api；只有用户明确要静态数据、表达式或 SQL 时才用后三种。',
  'code 是数据源唯一编码：英文小写蛇形，以字母开头，只能用字母 / 数字 / 下划线 / 连字符，不超过 50 字符。',
  'url 是接口路径或完整地址，不要编造主机名；method 取 GET / POST / PUT / DELETE。',
  'params 是 Query 参数对象，body 是请求体对象（只有 POST / PUT / DELETE 需要）；值可以用 {{ vars.xxx }} 引用变量。',
  'result 描述响应包络映射：{ code, codeValue, data, msg }，缺省为 code / 0 / data / msg。',
  'mockData 给一个与响应 data 形状一致的示例（对象或数组），可选。',
  '不要输出真实密钥、令牌、Cookie 或个人隐私。',
  '全部使用简体中文（code / url / method 除外）。',
];

const OUTPUT_EXAMPLE = {
  code: 'device_page',
  name: '分页查询设备',
  description: '按名称与状态分页查询设备列表',
  sourceType: 'api',
  autoLoad: true,
  url: '/device/page',
  method: 'POST',
  params: { page: 1, pageSize: 20, keyword: '{{ vars.keyword }}' },
  body: { status: '{{ vars.deviceStatus }}' },
  mockData: {
    list: [{ id: 1, name: '设备 A', status: 'online' }],
    total: 1,
  },
  result: { code: 'code', codeValue: 0, data: 'data', msg: 'message' },
  explanation: '从接口文档整理：Query 放分页参数，Body 放筛选条件',
};

/** 响应包络映射（表单方向，全部以字符串编辑） */
export interface ModuleDataSourceResult {
  code: string;
  codeValue: string;
  data: string;
  msg: string;
}

/** 面板预览与「应用到表单」用的数据源草稿 */
export interface ModuleDataSourceDraft {
  code: string;
  name: string;
  description: string;
  sourceType: ApiSourceType;
  autoLoad: boolean;
  url: string;
  method: ModuleDataSourceMethod;
  params?: Record<string, unknown>;
  body?: Record<string, unknown>;
  mockData?: unknown;
  result: ModuleDataSourceResult;
  data?: unknown;
  expression: string;
  connection: string;
  sql: string;
  explanation: string;
}

export interface ModuleDataSourceContextInput {
  /** 已有数据源：用于去重，也让模型了解命名风格 */
  existing?: Array<{
    code?: string;
    name?: string;
    sourceType?: string;
    method?: string;
    url?: string;
  }> | null;
  /** 归属模块名称（模块 ID 由用户在表单里选，模型不参与） */
  modules?: Array<{ name: string }> | null;
  /** 变量清单：params / body 里可用 {{ vars.xxx }} 引用 */
  variables?: Array<{ name: string; type?: string; description?: string }> | null;
  /** 上一版草稿：继续调整时作为当前值发送 */
  current?: ModuleDataSourceDraft | null;
}

function clip(value: string, max = MAX_TEXT): string {
  return value.length > max ? `${value.slice(0, max)}…` : value;
}

function textOf(value: unknown, max = MAX_TEXT): string {
  return typeof value === 'string' ? clip(value.trim(), max) : '';
}

function sanitizeCode(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^[_-]+|[_-]+$/g, '')
    .slice(0, 50);
}

function normalizeMethod(value: unknown): { method: ModuleDataSourceMethod; fallback: boolean } {
  const method = textOf(value, 20).toUpperCase() as ModuleDataSourceMethod;
  if ((METHODS as readonly string[]).includes(method)) return { method, fallback: false };
  return { method: 'GET', fallback: Boolean(method) };
}

function normalizeSourceType(value: unknown): { sourceType: ApiSourceType; fallback: boolean } {
  const sourceType = textOf(value, 20).toLowerCase() as ApiSourceType;
  if (SOURCE_TYPES.includes(sourceType)) return { sourceType, fallback: false };
  return { sourceType: 'api', fallback: Boolean(sourceType) };
}

function normalizeObject(value: unknown): Record<string, unknown> | undefined {
  if (isPlainRecord(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    const parsed = extractJsonValue(value);
    if (isPlainRecord(parsed)) return parsed;
  }
  return undefined;
}

/** 兼容 `requestArgs: [{ key, value, mode }]`（api_generate 的形状）：query → params，其余 → body */
function splitRequestArgs(
  raw: unknown,
  method: ModuleDataSourceMethod,
): { params?: Record<string, unknown>; body?: Record<string, unknown> } {
  if (!Array.isArray(raw)) return {};
  const params: Record<string, unknown> = {};
  const body: Record<string, unknown> = {};
  const defaultMode = method === 'GET' ? 'query' : 'body';

  raw.slice(0, 50).forEach((item) => {
    if (!isPlainRecord(item)) return;
    const key = textOf(item.key ?? item.name, 100);
    if (!key || UNSAFE_KEYS.has(key)) return;
    const mode = textOf(item.mode, 20).toLowerCase() || defaultMode;
    const target = mode === 'query' ? params : body;
    target[key] = item.value;
  });

  return {
    ...(Object.keys(params).length ? { params } : {}),
    ...(Object.keys(body).length ? { body } : {}),
  };
}

function normalizeResult(raw: unknown): ModuleDataSourceResult {
  const record = isPlainRecord(raw) ? raw : {};
  const rawCodeValue = record.codeValue;
  let codeValue = '0';
  if (typeof rawCodeValue === 'number' && Number.isFinite(rawCodeValue)) {
    codeValue = String(rawCodeValue);
  } else if (typeof rawCodeValue === 'string' && rawCodeValue.trim()) {
    codeValue = rawCodeValue.trim().slice(0, 20);
  }

  return {
    code: textOf(record.code, 50) || 'code',
    codeValue,
    data: textOf(record.data, 50) || 'data',
    msg: textOf(record.msg ?? record.message, 50) || 'msg',
  };
}

export function buildModuleDataSourceContext(input: ModuleDataSourceContextInput = {}): Record<string, unknown> {
  return {
    dataSourceSchema: {
      version: 1,
      locale: 'zh-CN',
      scope: 'module',
      rules: RULES,
      outputExample: OUTPUT_EXAMPLE,
      sourceTypes: SOURCE_TYPES.map((value) => ({ value, label: SOURCE_TYPE_LABELS[value] })),
      methods: METHODS,
    },
    existingDataSources: (input.existing || []).slice(0, 60).map((dataSource) => ({
      code: dataSource.code || '',
      ...(dataSource.name ? { name: clip(dataSource.name, 50) } : {}),
      ...(dataSource.sourceType ? { sourceType: dataSource.sourceType } : {}),
      ...(dataSource.method ? { method: dataSource.method } : {}),
      ...(dataSource.url ? { url: clip(dataSource.url, 200) } : {}),
    })),
    modules: (input.modules || []).slice(0, 50).map((module) => ({ name: module.name })),
    pageVariables: (input.variables || []).slice(0, 50).map((variable) => ({
      name: variable.name,
      type: variable.type || '',
      ...(variable.description ? { description: clip(variable.description, 60) } : {}),
    })),
    ...(input.current
      ? {
          currentDataSource: {
            code: input.current.code,
            name: input.current.name,
            sourceType: input.current.sourceType,
            url: input.current.url,
            method: input.current.method,
            ...(input.current.params ? { params: input.current.params } : {}),
            ...(input.current.body ? { body: input.current.body } : {}),
            ...(input.current.expression ? { expression: input.current.expression } : {}),
          },
        }
      : {}),
  };
}

/** 兼容 `{ api }` / `{ dataSource }` / `{ datasource }` / 顶层对象 / 顶层数组五种形状 */
function draftRecordOf(raw: unknown): Record<string, unknown> | null {
  if (Array.isArray(raw)) return isPlainRecord(raw[0]) ? raw[0] : null;
  if (!isPlainRecord(raw)) return null;

  for (const key of ['dataSource', 'datasource', 'api', 'definition', 'draft']) {
    const nested = raw[key];
    if (isPlainRecord(nested)) return nested;
  }

  return raw;
}

/** 模型输出一律不可信：来源类型 / 方法走白名单，JSON 字段必须是对象 */
export function normalizeModuleDataSourceDraft(raw: unknown, existingCodes?: string[] | null): AiDraftParseResult {
  const record = draftRecordOf(raw);
  if (!record) return { value: null, error: 'AI 结果不是 JSON 对象或数组' };

  const warnings: string[] = [];

  const rawCode = textOf(record.code ?? record.key, 60);
  const code = rawCode ? sanitizeCode(rawCode) : '';
  if (rawCode && (!code || !CODE_PATTERN.test(code) || UNSAFE_KEYS.has(code))) {
    return { value: null, error: `AI 返回的数据源编码「${rawCode}」不合法，请在表单里手动填写` };
  }
  if (rawCode && rawCode !== code) warnings.push(`数据源编码已整理为 ${code}`);

  const existing = new Set((existingCodes || []).filter(Boolean));
  if (code && existing.has(code)) {
    return { value: null, error: `数据源编码 ${code} 已存在，请直接编辑该数据源，或换个需求再生成` };
  }

  const rawName = textOf(record.name ?? record.title, 100);
  const name = rawName || code;
  const description = textOf(record.description, 500);

  const sourceType = normalizeSourceType(record.sourceType ?? record.type);
  if (sourceType.fallback) {
    warnings.push(`来源类型不在 api/static/expression/database 内，已按 HTTP 接口处理`);
  }

  const method = normalizeMethod(record.method);
  if (method.fallback) warnings.push(`请求方法 ${textOf(record.method, 20)} 不支持，已按 GET 处理`);

  const args = splitRequestArgs(record.requestArgs, method.method);
  const explicitParams = normalizeObject(record.params ?? record.query);
  const explicitBody = normalizeObject(record.body ?? record.requestBody);
  const params = explicitParams || args.params;
  const body = explicitBody || args.body;

  const url = textOf(record.url ?? record.path ?? record.endpoint);
  const expression = textOf(record.expression);
  const connection = textOf(record.connection);
  const sql = textOf(record.sql);
  const data = record.data ?? record.staticData;
  const mockData = record.mockData ?? record.mock;
  const autoLoad = record.autoLoad === false ? false : true;

  if (record.contract !== undefined) {
    warnings.push('管理端数据源表单不维护契约字段，已忽略 contract');
  }

  // 只有编码、没有任何可用的配置时不算结果，避免把空壳填进表单
  const recognized = Boolean(rawName || url || expression || connection || sql || data !== undefined);
  if (!recognized) {
    return { value: null, error: 'AI 结果里没有可用的数据源配置' };
  }

  const explanation = pickText(record.explanation, record.reason, record.summary);
  const draft: ModuleDataSourceDraft = {
    code,
    name: name || code,
    description,
    sourceType: sourceType.sourceType,
    autoLoad,
    url,
    method: method.method,
    ...(params ? { params } : {}),
    ...(body ? { body } : {}),
    ...(mockData !== undefined ? { mockData } : {}),
    result: normalizeResult(record.result),
    ...(data !== undefined ? { data } : {}),
    expression,
    connection,
    sql,
    explanation,
  };

  return { value: draft, ...(warnings.length ? { warnings } : {}) };
}

/** 优先结构化 `done.result.schema`，其次正文 JSON；不做事后兜底 */
export function parseModuleDataSourceDraft(done: AiStreamDone, existingCodes?: string[] | null): AiDraftParseResult {
  const attachExplanation = (parsed: AiDraftParseResult) => {
    const draft = parsed.value as ModuleDataSourceDraft | null;
    if (draft && !draft.explanation) draft.explanation = pickText(done.result?.explanation);
    return parsed;
  };

  const structured = done.result?.schema;
  if (structured !== undefined && structured !== null) {
    const parsed = normalizeModuleDataSourceDraft(structured, existingCodes);
    if (parsed.value) return attachExplanation(parsed);
  }

  const text = pickText(done.result?.content, done.content);
  const extracted = extractJsonValue(text);
  if (extracted !== undefined) {
    const parsed = normalizeModuleDataSourceDraft(extracted, existingCodes);
    if (parsed.value) return attachExplanation(parsed);
    return parsed;
  }

  return { value: null, error: 'AI 没有返回可解析的 JSON 数据源配置' };
}

export function formatModuleDataSourcePreview(value: unknown): string {
  const draft = value as ModuleDataSourceDraft | null;
  if (!draft) return '没有可应用的数据源';
  const lines: string[] = [];
  if (draft.code) lines.push(`编码：${draft.code}`);
  lines.push(`名称：${draft.name}`);
  lines.push(`类型：${SOURCE_TYPE_LABELS[draft.sourceType] || draft.sourceType}`);
  lines.push(`自动加载：${draft.autoLoad ? '是' : '否'}`);
  if (draft.sourceType === 'api') {
    if (draft.url) lines.push(`请求：${draft.method} ${draft.url}`);
    if (draft.params) lines.push(`Query：${JSON.stringify(draft.params)}`);
    if (draft.body) lines.push(`Body：${JSON.stringify(draft.body)}`);
    lines.push(
      `响应解析：${draft.result.code} = ${draft.result.codeValue}，data 取 ${draft.result.data}，消息取 ${draft.result.msg}`,
    );
    if (draft.mockData !== undefined) lines.push('Mock：已提供');
  } else if (draft.sourceType === 'static') {
    lines.push(`静态数据：${JSON.stringify(draft.data) ?? '未提供'}`);
  } else if (draft.sourceType === 'expression') {
    lines.push(`表达式：${draft.expression || '未提供'}`);
  } else if (draft.sourceType === 'database') {
    lines.push(`连接：${draft.connection || '未提供'}`);
    lines.push(`SQL：${draft.sql || '未提供'}`);
  }
  if (draft.description) lines.push(`描述：${draft.description}`);
  if (draft.explanation) lines.push('', draft.explanation);
  return lines.join('\n');
}
