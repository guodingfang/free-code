import type { ApiContract, ApiDefinition, ContractField, ContractParam } from '@free-code/types';
import { inferRequestParams } from './merge';

/**
 * OpenAPI 3.0 文档生成（Milestone C）：把页面数据源的出入参契约（VO 出参 / DTO 入参）映射为
 * paths 下的 operation。纯函数、无 Vue/UI 依赖 —— 编辑器「导出 OpenAPI」弹框与 admin 复用。
 *
 * 映射规则（设计方案 §7.1）：
 * - url + method        → paths['/…'] 下对应 method（绝对 url 拆 server 进 servers[]）
 * - contract.requestParams（缺省回退 def.params 推断）→ parameters[]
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
  /** 生效环境：命中时优先取 def.stgApi/preApi/prdApi 作为绝对端点 */
  env?: '' | 'stg' | 'pre' | 'prd';
}

const ENV_KEY = { stg: 'stgApi', pre: 'preApi', prd: 'prdApi' } as const;

const BODY_METHODS = new Set(['POST', 'PUT', 'DELETE']);

/** 数组元素标量 / object 顶层字段 → object（properties + required） */
function objectOf(fields: ContractField[] | undefined): JsonSchema {
  const props = (fields ?? []).filter((f) => f.name);
  const obj: JsonSchema = { type: 'object' };
  if (props.length) {
    obj.properties = Object.fromEntries(props.map((f) => [f.name, fieldSchema(f)]));
  }
  const req = props.filter((f) => f.required).map((f) => f.name);
  if (req.length) obj.required = req;
  return obj;
}

/** 契约字段树 → JSON Schema（递归；type/format/description/example/enum/required 全部落位） */
export function fieldSchema(f: ContractField | undefined): JsonSchema {
  if (!f) return {};
  const s: JsonSchema = { type: f.type };
  if (f.format) s.format = f.format;
  if (f.description) s.description = f.description;
  if (f.example !== undefined) s.example = f.example;
  if (f.enum?.length) s.enum = f.enum;
  if (f.type === 'object') {
    const nested = objectOf(f.properties);
    if (nested.properties) s.properties = nested.properties;
    if (nested.required) s.required = nested.required;
  } else if (f.type === 'array') {
    s.items = f.items ? fieldSchema(f.items) : {};
  }
  return s;
}

/** requestParams 单条 → OpenAPI parameter 对象 */
function paramObject(p: ContractParam): JsonSchema {
  const out: JsonSchema = { name: p.name, in: p.in, required: !!p.required };
  if (p.description) out.description = p.description;
  out.schema = { type: p.type };
  if (p.example !== undefined) out.example = p.example;
  return out;
}

/** 出参契约 → 信封 data 区的 VO schema（含裸数组行 / 分页对象形态） */
function dataSchemaOf(c: ApiContract | undefined): JsonSchema {
  const fields = c?.responseData ?? [];
  if (!fields.length) return {};
  if (c?.responseIsArray) return { type: 'array', items: objectOf(fields) };
  return objectOf(fields);
}

/** 相对路径 / 绝对 url → { server?, path }（server 只放 origin，path 以 / 开头） */
function splitEndpoint(raw: string, apiPrefix?: string): { servers: string[]; path: string } {
  const trimmed = (raw || '').trim().split('?')[0];
  if (!trimmed) return { servers: [], path: '/' };
  const m = /^(https?:\/\/[^/]+)(\/.*)$/.exec(trimmed);
  if (m) return { servers: [m[1]], path: m[2] };
  return {
    servers: apiPrefix ? [apiPrefix] : [],
    path: trimmed.startsWith('/') ? trimmed : `/${trimmed}`,
  };
}

/**
 * 接口定义 → operation 对象；sourceType !== 'api' / 缺 url/method 时返回 undefined。
 * requestParams 用契约（人工）优先；无契约时用 def.params 推断兜底（保持每个 api 源都可导出）。
 */
function operationOf(apiId: string, def: ApiDefinition, apiPrefix?: string): JsonSchema | undefined {
  if (def.sourceType !== 'api' || !def.url || !def.method) return undefined;
  const params = def.contract?.requestParams?.length ? def.contract.requestParams : inferRequestParams(def);
  const body = BODY_METHODS.has(def.method) ? def.contract?.requestBody : undefined;
  const op: JsonSchema = {
    summary: def.name || apiId,
    operationId: apiId,
    ...(def.description ? { description: def.description } : {}),
  };
  const named = (params ?? []).filter((p) => p.name);
  if (named.length) op.parameters = named.map(paramObject);
  if (body) {
    op.requestBody = {
      required: true,
      content: { 'application/json': { schema: fieldSchema(body) } },
    };
  }
  // 信封：{ code, data, msg }（result 映射字段名；缺省 message）
  const codeKey = def.result?.code || 'code';
  const msgKey = def.result?.msg || 'message';
  const dataKey = def.result?.data || 'data';
  op.responses = {
    '200': {
      description: 'OK',
      content: {
        'application/json': {
          schema: {
            type: 'object',
            properties: {
              [codeKey]: {
                type: 'number',
                ...(def.result && def.result.codeValue !== undefined
                  ? { description: `业务状态码（成功为 ${def.result.codeValue}）` }
                  : {}),
              },
              [msgKey]: { type: 'string', description: '业务提示信息' },
              [dataKey]: dataSchemaOf(def.contract),
            },
            required: [codeKey, msgKey, dataKey],
          },
        },
      },
    },
  };
  return op;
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
  Object.entries(apis ?? {}).forEach(([apiId, def]) => {
    if (def.sourceType !== 'api') return;
    // 命中环境则用环境端点（全量绝对 url），否则用 def.url
    const envUrlKey = options.env ? ENV_KEY[options.env] : undefined;
    const envUrl = envUrlKey ? (def as any)[envUrlKey] : undefined;
    const endpoint = splitEndpoint(envUrl || def.url || '', options.apiPrefix);
    endpoint.servers.forEach((s) => servers.add(s));
    const op = operationOf(apiId, def, options.apiPrefix);
    if (!op) return;
    const method = (def.method as string).toLowerCase();
    paths[endpoint.path] = { ...(paths[endpoint.path] || {}), [method]: op };
  });
  const doc: JsonSchema = {
    openapi: '3.0.3',
    info: {
      title: options.title || '页面接口契约',
      version: new Date().toISOString().slice(0, 10),
    },
    paths,
  };
  if (servers.size) doc.servers = [...servers].map((url) => ({ url }));
  return doc;
}
