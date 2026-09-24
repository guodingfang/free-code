import type { ApiContract, ApiDefinition, ContractField, ContractParam } from '@free-code/types';
import { inferRequestParams } from './merge';

/**
 * OpenAPI 3.0 文档生成（Milestone C）：把页面数据源的出入参契约（VO 出参 / DTO 入参）映射为
 * paths 下的 operation。纯函数、无 Vue/UI 依赖 —— 编辑器「导出 OpenAPI」弹框与 admin 复用。
 *
 * 映射规则（设计方案 §7.1）：
 * - url + method        → paths['/…'] 下对应 method（绝对 url 拆 server 进 servers[]）
 * - contract.requestParams（缺省回退 definition.params 推断）→ parameters[]
 * - contract.requestBody                              → requestBody.content['application/json'].schema
 * - responseData / responseIsArray / pagination       → responses['200'] 信封 data 区的 VO schema
 * - result 信封映射       → 缺省 { code, data, message }（ApiResponse 默认名）
 * - sourceType !== 'api' → 跳过（无 HTTP path）
 */

/** JSON Schema（Draft-07 子集）节点，导出用宽松类型 */
export type JsonSchema = Record<string, any>;

export interface BuildOpenApiOptions {
  /** 页面名（info.title） */
  title?: string;
  /** 公共 API 前缀（相对路径时作为 servers[].url，如 /gateway） */
  apiPrefix?: string;
  /** 生效环境：命中时优先取 definition.stgApi/preApi/prdApi 作为绝对端点 */
  env?: '' | 'stg' | 'pre' | 'prd';
}

const ENV_KEY = { stg: 'stgApi', pre: 'preApi', prd: 'prdApi' } as const;

const BODY_METHODS = new Set(['POST', 'PUT', 'DELETE']);

/** 数组元素标量 / object 顶层字段 → object（properties + required） */
function objectOf(fields: ContractField[] | undefined): JsonSchema {
  const props = (fields ?? []).filter((field) => field.name);
  const object: JsonSchema = { type: 'object' };
  if (props.length) {
    object.properties = Object.fromEntries(props.map((field) => [field.name, fieldSchema(field)]));
  }
  const requiredNames = props.filter((field) => field.required).map((field) => field.name);
  if (requiredNames.length) object.required = requiredNames;
  return object;
}

/** 契约字段树 → JSON Schema（递归；type/format/description/example/enum/required 全部落位） */
export function fieldSchema(field: ContractField | undefined): JsonSchema {
  if (!field) return {};
  const schema: JsonSchema = { type: field.type };
  if (field.format) schema.format = field.format;
  if (field.description) schema.description = field.description;
  if (field.example !== undefined) schema.example = field.example;
  if (field.enum?.length) schema.enum = field.enum;
  if (field.type === 'object') {
    const nested = objectOf(field.properties);
    if (nested.properties) schema.properties = nested.properties;
    if (nested.required) schema.required = nested.required;
  } else if (field.type === 'array') {
    schema.items = field.items ? fieldSchema(field.items) : {};
  }
  return schema;
}

/** requestParams 单条 → OpenAPI parameter 对象 */
function paramObject(param: ContractParam): JsonSchema {
  const out: JsonSchema = { name: param.name, in: param.in, required: !!param.required };
  if (param.description) out.description = param.description;
  out.schema = { type: param.type };
  if (param.example !== undefined) out.example = param.example;
  return out;
}

/** 出参契约 → 信封 data 区的 VO schema（含裸数组行 / 分页对象形态） */
function dataSchemaOf(contract: ApiContract | undefined): JsonSchema {
  const fields = contract?.responseData ?? [];
  if (!fields.length) return {};
  if (contract?.responseIsArray) return { type: 'array', items: objectOf(fields) };
  return objectOf(fields);
}

/** 相对路径 / 绝对 url → { server?, path }（server 只放 origin，path 以 / 开头） */
function splitEndpoint(raw: string, apiPrefix?: string): { servers: string[]; path: string } {
  const trimmed = (raw || '').trim().split('?')[0];
  if (!trimmed) return { servers: [], path: '/' };
  const match = /^(https?:\/\/[^/]+)(\/.*)$/.exec(trimmed);
  if (match) return { servers: [match[1]], path: match[2] };
  return {
    servers: apiPrefix ? [apiPrefix] : [],
    path: trimmed.startsWith('/') ? trimmed : `/${trimmed}`,
  };
}

/**
 * 接口定义 → operation 对象；sourceType !== 'api' / 缺 url/method 时返回 undefined。
 * requestParams 用契约（人工）优先；无契约时用 definition.params 推断兜底（保持每个 api 源都可导出）。
 */
function operationOf(apiId: string, definition: ApiDefinition, apiPrefix?: string): JsonSchema | undefined {
  if (definition.sourceType !== 'api' || !definition.url || !definition.method) return undefined;
  const params = definition.contract?.requestParams?.length
    ? definition.contract.requestParams
    : inferRequestParams(definition);
  const body = BODY_METHODS.has(definition.method) ? definition.contract?.requestBody : undefined;
  const operation: JsonSchema = {
    summary: definition.name || apiId,
    operationId: apiId,
    ...(definition.description ? { description: definition.description } : {}),
  };
  const named = (params ?? []).filter((param) => param.name);
  if (named.length) operation.parameters = named.map(paramObject);
  if (body) {
    operation.requestBody = {
      required: true,
      content: { 'application/json': { schema: fieldSchema(body) } },
    };
  }
  // 信封：{ code, data, msg }（result 映射字段名；缺省 message）
  const codeKey = definition.result?.code || 'code';
  const msgKey = definition.result?.msg || 'message';
  const dataKey = definition.result?.data || 'data';
  operation.responses = {
    '200': {
      description: 'OK',
      content: {
        'application/json': {
          schema: {
            type: 'object',
            properties: {
              [codeKey]: {
                type: 'number',
                ...(definition.result && definition.result.codeValue !== undefined
                  ? { description: `业务状态码（成功为 ${definition.result.codeValue}）` }
                  : {}),
              },
              [msgKey]: { type: 'string', description: '业务提示信息' },
              [dataKey]: dataSchemaOf(definition.contract),
            },
            required: [codeKey, msgKey, dataKey],
          },
        },
      },
    },
  };
  return operation;
}

/**
 * 页面 apis → OpenAPI 3.0 文档。
 * @param apis  页面级数据源字典（usePageStore.apis）
 * @param options env/标题/公共前缀；env 命中时该 api 若配了 stgApi/preApi/prdApi 则以其为端点
 */
export function buildOpenApi3(
  apis: Record<string, ApiDefinition> | undefined,
  options: BuildOpenApiOptions = {},
): JsonSchema {
  const servers = new Set<string>();
  const paths: JsonSchema = {};
  Object.entries(apis ?? {}).forEach(([apiId, definition]) => {
    if (definition.sourceType !== 'api') return;
    // 命中环境则用环境端点（全量绝对 url），否则用 definition.url
    const envUrlKey = options.env ? ENV_KEY[options.env] : undefined;
    const envUrl = envUrlKey ? (definition as any)[envUrlKey] : undefined;
    const endpoint = splitEndpoint(envUrl || definition.url || '', options.apiPrefix);
    endpoint.servers.forEach((server) => servers.add(server));
    const operation = operationOf(apiId, definition, options.apiPrefix);
    if (!operation) return;
    const method = (definition.method as string).toLowerCase();
    paths[endpoint.path] = { ...(paths[endpoint.path] || {}), [method]: operation };
  });
  const document: JsonSchema = {
    openapi: '3.0.3',
    info: {
      title: options.title || '页面接口契约',
      version: new Date().toISOString().slice(0, 10),
    },
    paths,
  };
  if (servers.size) document.servers = [...servers].map((url) => ({ url }));
  return document;
}
