import type { AiStreamDone } from '../stream/types';
import { extractJsonValue, isPlainRecord, pickText } from '../json';
import type { ApiArgMode, ApiContract, ContractField, ContractParam } from '@free-code/types';
import type { AiDraftParseResult } from './types';

const METHODS = ['GET', 'POST', 'PUT', 'DELETE'] as const;
type HttpMethod = (typeof METHODS)[number];

const FIELD_TYPES = ['string', 'number', 'integer', 'boolean', 'object', 'array'] as const;
const PARAM_TYPES = ['string', 'number', 'integer', 'boolean'] as const;
const PARAM_IN = ['query', 'path', 'header'] as const;
const ARG_MODES = ['query', 'body'] as const;

const MAX_FIELD_COUNT = 200;
const MAX_FIELD_DEPTH = 6;

export interface ApiDraftArg {
  key: string;
  value: string;
  mode: ApiArgMode;
}

export interface ApiDraftMapping {
  code?: string;
  codeValue?: number;
  data?: string;
  msg?: string;
}

export interface ApiDraft {
  name?: string;
  description?: string;
  method?: HttpMethod;
  url?: string;
  requestArgs?: ApiDraftArg[];
  result?: ApiDraftMapping;
  contract?: ApiContract;
  explanation?: string;
}

export interface ApiDraftContextInput {
  name?: string;
  description?: string;
  method?: string;
  url?: string;
  requestArgs?: Array<{ key: string; value: string; mode: string }>;
  useMock?: boolean;
  contract?: ApiContract | null;
  variables?: Array<{ name: string; type?: string; description?: string }>;
}

const RULES = [
  '只输出 JSON，不要输出 Markdown 代码围栏或额外说明。',
  '顶层字段只允许：name / description / method / url / requestArgs / result / contract / explanation。',
  'method 取 GET / POST / PUT / DELETE；url 是接口路径或完整地址，不要编造主机名。',
  'requestArgs 是接口级默认参数：[{ key, value, mode }]；mode 取 query / body，值可以是 {{ vars.xxx }} 表达式。',
  'result 描述响应信封映射：{ code, codeValue, data, msg }，缺省为 code / 0 / data / msg。',
  'contract.responseData 是「解包后的 data 层」字段树，不要把 code/message 外壳写进去；字段类型取 string/number/integer/boolean/object/array。',
  '数组字段用 items 描述元素，对象字段用 properties 描述子字段；分页响应用 pagination { listField, totalField }。',
  'query/path/header 入参放 contract.requestParams；body 型方法的结构放 contract.requestBody。',
  '不要输出密钥、令牌、Cookie 或个人隐私。',
];

const OUTPUT_EXAMPLE = {
  name: '分页查询设备',
  description: '按名称与状态分页查询设备列表',
  method: 'POST',
  url: '/device/page',
  requestArgs: [
    { key: 'page', value: '1', mode: 'body' },
    { key: 'pageSize', value: '20', mode: 'body' },
    { key: 'keyword', value: '{{ vars.keyword }}', mode: 'body' },
  ],
  result: { code: 'code', codeValue: 0, data: 'data', msg: 'message' },
  contract: {
    requestBody: {
      name: 'body',
      type: 'object',
      origin: 'sample',
      properties: [
        { name: 'page', type: 'integer', origin: 'sample' },
        { name: 'pageSize', type: 'integer', origin: 'sample' },
        { name: 'keyword', type: 'string', origin: 'sample' },
      ],
    },
    responseData: [
      { name: 'list', type: 'array', origin: 'sample', items: { name: 'item', type: 'object', origin: 'sample' } },
      { name: 'total', type: 'integer', origin: 'sample' },
    ],
    pagination: { listField: 'list', totalField: 'total' },
  },
  explanation: '从接口文档整理：分页参数走 body，返回列表 + 总数',
};

/** 组装请求 context；当前接口与页面变量用于「在原配置上调整」 */
export function buildApiDraftContext(input: ApiDraftContextInput): Record<string, unknown> {
  const currentApi: Record<string, unknown> = {};
  if (input.name) currentApi.name = input.name;
  if (input.description) currentApi.description = input.description;
  if (input.method) currentApi.method = input.method;
  if (input.url) currentApi.url = input.url;
  if (input.requestArgs?.length) currentApi.requestArgs = input.requestArgs.slice(0, 50);
  if (input.useMock !== undefined) currentApi.useMock = input.useMock;
  if (input.contract) currentApi.contract = input.contract;

  return {
    apiDraftSchema: {
      version: 1,
      locale: 'zh-CN',
      rules: RULES,
      outputExample: OUTPUT_EXAMPLE,
    },
    currentApi,
    pageVariables: (input.variables || []).slice(0, 50).map((variable) => ({
      name: variable.name,
      type: variable.type || '',
      description: variable.description || '',
    })),
  };
}

function textOf(value: unknown, max: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : undefined;
}

function normalizeFieldType(value: unknown): ContractField['type'] {
  const raw = String(value || '')
    .trim()
    .toLowerCase();
  if (raw === 'int' || raw === 'long') return 'integer';
  if (raw === 'float' || raw === 'double' || raw === 'decimal') return 'number';
  if (raw === 'bool') return 'boolean';
  if (raw === 'str') return 'string';
  if (raw === 'list' || raw === '[]') return 'array';
  if (raw === 'dict' || raw === 'map') return 'object';
  return (FIELD_TYPES as readonly string[]).includes(raw) ? (raw as ContractField['type']) : 'string';
}

function exampleOf(value: unknown): unknown {
  if (value === undefined) return undefined;
  if (typeof value === 'bigint') return String(value);
  if (typeof value === 'function' || typeof value === 'symbol') return undefined;
  return value;
}

function enumOf(value: unknown): unknown[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const items = value.filter(
    (item) => item === null || ['string', 'number', 'boolean'].includes(typeof item),
  ) as unknown[];
  return items.length ? items.slice(0, 50) : undefined;
}

function normalizeField(raw: unknown, depth: number, budget: { count: number }): ContractField | null {
  if (depth > MAX_FIELD_DEPTH || budget.count <= 0 || !isPlainRecord(raw)) return null;
  const name = textOf(raw.name, 100);
  if (!name) return null;
  budget.count -= 1;

  const field: ContractField = {
    name,
    type: normalizeFieldType(raw.type),
    origin: 'sample',
  };
  if (raw.required === true) field.required = true;
  const format = textOf(raw.format, 50);
  if (format) field.format = format;
  const description = textOf(raw.description, 200);
  if (description) field.description = description;
  const example = exampleOf(raw.example);
  if (example !== undefined) field.example = example;
  const enumValues = enumOf(raw.enum);
  if (enumValues) field.enum = enumValues;

  if (field.type === 'object' && Array.isArray(raw.properties)) {
    const properties = raw.properties
      .map((item) => normalizeField(item, depth + 1, budget))
      .filter((item): item is ContractField => item !== null);
    if (properties.length) field.properties = properties;
  }
  if (field.type === 'array') {
    // 数组元素常省略 name，补一个占位名，避免整棵 items 被丢掉
    const itemsRaw = isPlainRecord(raw.items)
      ? { ...raw.items, name: textOf(raw.items.name, 100) || 'item' }
      : raw.items;
    const items = normalizeField(itemsRaw, depth + 1, budget);
    field.items = items || { name: 'item', type: 'string', origin: 'sample' };
  }
  return field;
}

function normalizeFields(raw: unknown, max: number): ContractField[] {
  if (!Array.isArray(raw)) return [];
  const budget = { count: MAX_FIELD_COUNT };
  return raw
    .slice(0, max)
    .map((item) => normalizeField(item, 0, budget))
    .filter((item): item is ContractField => item !== null)
    .slice(0, max);
}

function normalizeParamType(value: unknown): ContractParam['type'] {
  const raw = String(value || '')
    .trim()
    .toLowerCase();
  if (raw === 'int') return 'integer';
  if (raw === 'float' || raw === 'double') return 'number';
  if (raw === 'bool') return 'boolean';
  return (PARAM_TYPES as readonly string[]).includes(raw) ? (raw as ContractParam['type']) : 'string';
}

function normalizeParams(raw: unknown): ContractParam[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const params: ContractParam[] = [];
  raw.slice(0, 50).forEach((item) => {
    if (!isPlainRecord(item)) return;
    const name = textOf(item.name, 100);
    if (!name) return;
    const paramIn = String(item.in || 'query')
      .trim()
      .toLowerCase();
    const param: ContractParam = {
      name,
      in: (PARAM_IN as readonly string[]).includes(paramIn) ? (paramIn as ContractParam['in']) : 'query',
      type: normalizeParamType(item.type),
    };
    const key = `${param.in}:${param.name}`;
    if (seen.has(key)) return;
    seen.add(key);
    if (item.required === true) param.required = true;
    const description = textOf(item.description, 200);
    if (description) param.description = description;
    const example = exampleOf(item.example);
    if (example !== undefined) param.example = example;
    params.push(param);
  });
  return params;
}

function normalizeRequestBody(raw: unknown): ContractField | undefined {
  if (!isPlainRecord(raw)) return undefined;
  const name = textOf(raw.name, 100) || 'body';
  const field = normalizeField({ ...raw, name }, 0, { count: MAX_FIELD_COUNT });
  return field || undefined;
}

function normalizeContract(raw: unknown): ApiContract | undefined {
  if (!isPlainRecord(raw)) return undefined;
  const contract: ApiContract = {};

  const requestParams = normalizeParams(raw.requestParams);
  if (requestParams.length) contract.requestParams = requestParams;

  const requestBody = normalizeRequestBody(raw.requestBody);
  if (requestBody) contract.requestBody = requestBody;

  const responseData = normalizeFields(raw.responseData, 60);
  if (responseData.length) contract.responseData = responseData;

  if (raw.responseIsArray === true) contract.responseIsArray = true;

  if (isPlainRecord(raw.pagination)) {
    const listField = textOf(raw.pagination.listField, 100);
    const totalField = textOf(raw.pagination.totalField, 100);
    if (listField || totalField) {
      contract.pagination = {
        ...(listField ? { listField } : {}),
        ...(totalField ? { totalField } : {}),
      };
    }
  }

  const hasContent = Boolean(
    contract.requestParams?.length ||
    contract.requestBody ||
    contract.responseData?.length ||
    contract.responseIsArray ||
    contract.pagination,
  );
  if (!hasContent) return undefined;
  contract.updatedAt = new Date().toISOString();
  return contract;
}

function toArgValue(value: unknown): string {
  if (typeof value === 'string') return value.slice(0, 4000);
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value).slice(0, 4000);
    } catch {
      return '';
    }
  }
  return String(value).slice(0, 4000);
}

function normalizeArgs(raw: unknown, method: HttpMethod): ApiDraftArg[] | undefined {
  let entries: Array<{ key: string; value: unknown; mode?: unknown }> = [];
  if (Array.isArray(raw)) {
    entries = raw.slice(0, 50).map((item) => {
      if (!isPlainRecord(item)) return { key: '', value: undefined };
      return { key: textOf(item.key ?? item.name, 100) || '', value: item.value, mode: item.mode };
    });
  } else if (isPlainRecord(raw)) {
    const modeMap = isPlainRecord(raw.argModes) ? raw.argModes : {};
    const argValues = isPlainRecord(raw.args) ? raw.args : raw;
    entries = Object.entries(argValues)
      .slice(0, 50)
      .map(([key, value]) => ({ key, value, mode: modeMap[key] }));
  }

  if (!entries.length) return undefined;
  const defaultMode: ApiArgMode = method === 'GET' ? 'query' : 'body';
  const args: ApiDraftArg[] = [];
  entries.forEach((entry) => {
    const key = entry.key.trim();
    if (key && ['__proto__', 'constructor', 'prototype'].includes(key)) return;
    const value = toArgValue(entry.value);
    if (!key && !value) return;
    const mode = String(entry.mode || '')
      .trim()
      .toLowerCase();
    args.push({
      key,
      value,
      mode: (ARG_MODES as readonly string[]).includes(mode) ? (mode as ApiArgMode) : defaultMode,
    });
  });
  return args;
}

function normalizeMapping(raw: unknown): ApiDraftMapping | undefined {
  if (!isPlainRecord(raw)) return undefined;
  const mapping: ApiDraftMapping = {};
  const code = textOf(raw.code, 50);
  if (code) mapping.code = code;
  const data = textOf(raw.data, 50);
  if (data) mapping.data = data;
  const msg = textOf(raw.msg ?? raw.message, 50);
  if (msg) mapping.msg = msg;
  const codeValue = Number(raw.codeValue);
  if (Number.isFinite(codeValue)) mapping.codeValue = codeValue;
  return Object.keys(mapping).length ? mapping : undefined;
}

function draftRecordOf(raw: unknown): Record<string, unknown> | null {
  if (!isPlainRecord(raw)) return null;
  const nestedKeys = ['api', 'apiDraft', 'datasource', 'dataSource', 'interface', 'definition'];
  for (const key of nestedKeys) {
    const nested = raw[key];
    if (isPlainRecord(nested)) return nested;
  }
  return raw;
}

const KNOWN_KEYS = new Set([
  'name',
  'description',
  'method',
  'url',
  'requestArgs',
  'result',
  'contract',
  'explanation',
  'api',
  'apiDraft',
  'datasource',
  'dataSource',
  'interface',
  'definition',
]);

/** 模型输出一律不可信：只收白名单字段，契约字段树做深度/数量上限 */
export function normalizeApiDraft(raw: unknown): AiDraftParseResult {
  const record = draftRecordOf(raw);
  if (!record) return { value: null, error: 'AI 结果不是 JSON 对象' };

  const draft: ApiDraft = {};
  const warnings: string[] = [];

  const name = textOf(record.name, 100);
  if (name) draft.name = name;
  const description = textOf(record.description, 500);
  if (description) draft.description = description;

  const method = String(record.method || '')
    .trim()
    .toUpperCase();
  if ((METHODS as readonly string[]).includes(method)) draft.method = method as HttpMethod;

  const url = textOf(record.url, 2000);
  if (url) draft.url = url;

  const methodForArgs = draft.method || 'GET';
  const args = normalizeArgs(record.requestArgs, methodForArgs);
  if (args) draft.requestArgs = args;

  const result = normalizeMapping(record.result);
  if (result) draft.result = result;

  const contract = normalizeContract(record.contract);
  if (contract) draft.contract = contract;

  const explanation = pickText(record.explanation, record.reason, record.summary);
  if (explanation) draft.explanation = explanation;

  const ignored = Object.keys(record).filter((key) => !KNOWN_KEYS.has(key));
  if (ignored.length) warnings.push(`已忽略字段：${ignored.slice(0, 8).join('、')}`);

  const recognized = Boolean(
    draft.name || draft.description || draft.method || draft.url || draft.requestArgs || draft.result || draft.contract,
  );
  if (!recognized) {
    return { value: null, error: 'AI 结果里没有可用的接口配置' };
  }
  return { value: draft, warnings };
}

/** 优先结构化 `done.result.schema`，其次正文 JSON */
export function parseApiDraft(done: AiStreamDone): AiDraftParseResult {
  const structured = isPlainRecord(done.result?.schema) ? done.result.schema : null;
  if (structured) {
    const parsed = normalizeApiDraft(structured);
    if (parsed.value) {
      const draft = parsed.value as ApiDraft;
      if (!draft.explanation) draft.explanation = pickText(done.result?.explanation);
      return parsed;
    }
  }

  const text = pickText(done.result?.content, done.content);
  const extracted = extractJsonValue(text);
  if (extracted !== undefined) {
    const parsed = normalizeApiDraft(extracted);
    if (parsed.value) {
      const draft = parsed.value as ApiDraft;
      if (!draft.explanation) draft.explanation = pickText(done.result?.explanation);
      return parsed;
    }
    return parsed;
  }

  return {
    value: null,
    error: structured ? 'AI 结果里没有可用的接口配置' : 'AI 没有返回可解析的 JSON 接口配置',
  };
}
