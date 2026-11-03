import type {
  AfterRequestRule,
  ApiDefinition,
  BeforeRequestRule,
  EnvKey,
  ModuleEnvConfig,
  RequestInterceptors,
} from '@free-code/types';
import type { PendingRequest } from '../interceptors';
import { pageApiClient } from '@free-code/utils';
import { get } from 'lodash-es';
import { applyBefore } from '../interceptors';
import { applyModuleEnvUrl, resolveEnvUrl, resolveModuleEnv, resolveRequestModuleId } from './env';

/**
 * 页面接口请求管线（纯函数）：组包 → 选链 → 前置拦截（可 mock/fail 短路）→ 发包 → 取数据字段。
 * 表达式上下文由调用方传入；凭证只来自配置，pageApiClient 不碰平台登录态。
 */

/** 页面级请求配置（apiPrefix/env/timeout/interceptors），由 pageStore 同步到 data store */
export interface RequestConfig {
  apiPrefix?: string;
  env?: string;
  timeout?: number;
  /** 页面级全局请求拦截器（L2，来自 pageStore.config.props.interceptors） */
  interceptors?: RequestInterceptors;
}

/** 模块多环境配置（key=moduleId；来自 `GET /modules/detail` 的 `envs`） */
export type ModuleEnvs = Record<string, Partial<Record<EnvKey, ModuleEnvConfig>> | undefined>;

/** 模块级全局拦截器（L1，key=moduleId） */
export type ModuleInterceptors = Record<string, RequestInterceptors | undefined>;

/** 取 baseURL 的路径段（绝对地址取 pathname）：用来识别 URL 是否已经自带了同一前缀 */
function basePathOf(baseURL?: string): string {
  if (!baseURL) return '';
  try {
    return new URL(baseURL, 'http://free-code.invalid').pathname.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

/**
 * 数据源 URL 约定自带网关前缀（如 `/api/users`）。模块 env 命中时上面已改写成绝对地址；
 * 没命中时 baseURL（页面 apiPrefix 或实例默认 `/api`）还会再拼一次，得到 `/api/api/users`。
 * 只剥离相对 URL 开头重复的那一段；绝对地址 axios 本来就忽略 baseURL。
 */
function stripDuplicateBasePath(url: string, baseURL?: string): string {
  if (!url || /^([a-z][a-z\d+\-.]*:)?\/\//i.test(url)) return url;
  const basePath = basePathOf(baseURL);
  if (!basePath || basePath === '/') return url;
  if (url !== basePath && !url.startsWith(`${basePath}/`)) return url;
  return url.slice(basePath.length) || '/';
}

export interface AssembleRequestInput {
  definition: ApiDefinition;
  params?: Record<string, any>;
  argModes?: Record<string, 'query' | 'body'>;
  requestConfig: RequestConfig;
  moduleEnvs: ModuleEnvs;
  pageModuleId?: string;
  /** 失败时不弹全局提示（运行时自检），透传给 pageApiClient 的响应拦截器 */
  silentError?: boolean;
}

/**
 * 组出待发请求（不含拦截器加工）；url/baseURL/method/apiResult 只读，
 * headers/params/data/timeout 供前置拦截器加工。
 */
export function assembleRequest({
  definition,
  params,
  argModes,
  requestConfig,
  moduleEnvs,
  pageModuleId,
  silentError,
}: AssembleRequestInput): PendingRequest {
  const method = (definition.method || 'GET').toUpperCase();
  const isBodyMethod = ['POST', 'PUT', 'DELETE'].includes(method);
  // 接口固定参数始终作为 query；事件参数按 argModes 归置，未显式指定的按方法默认（GET→query、POST→body）
  const query = { ...(definition.params || {}) };
  const modes = argModes || {};
  const bodyArgs: Record<string, any> = {};
  Object.entries(params || {}).forEach(([key, value]) => {
    if ((modes[key] || (isBodyMethod ? 'body' : 'query')) === 'body') bodyArgs[key] = value;
    else query[key] = value;
  });

  let body = definition.body;
  if (Object.keys(bodyArgs).length) {
    if (body && typeof body === 'object' && !Array.isArray(body)) {
      body = { ...body, ...bodyArgs }; // 对象 body 与 body 参数合并（参数优先）
    } else {
      body = bodyArgs; // 非对象 body（字符串/数组）→ body 参数整体作为请求体
    }
  }

  // 模块环境配置（当前环境那一份）：url 前缀映射 / timeout / headers 都来自这里。
  // 未配置（当前环境是空对象、或页面没有归属模块）时完全退回页面级配置。
  const requestModuleId = resolveRequestModuleId(pageModuleId, definition);
  const moduleEnv = resolveModuleEnv(requestModuleId ? moduleEnvs[requestModuleId] : undefined, requestConfig.env);
  // 页面 apiPrefix 作为「模块没配这个环境」时的回退；没配时由 pageApiClient 的实例 baseURL 兜底。
  // 两者都要和 URL 自带的前缀去重，否则 /api 与 /api/xxx 会拼成 /api/api/xxx。
  const baseURL = requestConfig.apiPrefix || undefined;

  return {
    url: stripDuplicateBasePath(
      applyModuleEnvUrl(resolveEnvUrl(definition, requestConfig.env), moduleEnv),
      baseURL || pageApiClient.defaults.baseURL,
    ),
    baseURL,
    timeout: moduleEnv?.timeout || requestConfig.timeout || undefined,
    method,
    // 模块环境请求头在前、接口自定义头在后：接口层写的同键覆盖模块默认值
    headers: { ...(moduleEnv?.headers || {}), ...(definition.headers || {}) },
    params: query,
    data: isBodyMethod ? body : definition.body,
    // 响应包络映射随请求带到 pageApiClient：成功码校验 + 失败提示都在它的响应拦截器里做
    //（页面接口的请求行为只由接口配置决定，不依赖平台登录态）
    apiResult: definition.result,
    // 自检发起的请求：失败只抛错不弹提示（详见 PendingRequest.silentError）
    silentError: silentError || undefined,
  };
}

export interface SelectInterceptorsInput {
  definition: ApiDefinition;
  requestConfig: RequestConfig;
  moduleInterceptors: ModuleInterceptors;
  pageModuleId?: string;
}

/** 组装某定义的生效拦截链（Koa 洋葱：L1模块 → L2页面 → L3接口；after 反向折返） */
export function selectInterceptors({
  definition,
  requestConfig,
  moduleInterceptors,
  pageModuleId,
}: SelectInterceptorsInput): { before: BeforeRequestRule[]; after: AfterRequestRule[] } {
  // L1 来源：reference 数据源用它自己的模块；自建接口用页面的归属模块
  //（与 assembleRequest 的模块归属同源，moduleEnvs 也按这个口径取）
  const moduleId = resolveRequestModuleId(pageModuleId, definition);
  const moduleChain = moduleId ? moduleInterceptors[moduleId] : undefined;
  const page = requestConfig.interceptors;
  const own = definition.interceptors;
  const overlay = definition.interceptorAfter;
  return {
    before: [...(moduleChain?.before ?? []), ...(page?.before ?? []), ...(own?.before ?? [])],
    after: [...(own?.after ?? []), ...(overlay ?? []), ...(page?.after ?? []), ...(moduleChain?.after ?? [])],
  };
}

/**
 * 只取数据字段。**成功码校验不在这里**：result 映射随请求交给 pageApiClient，
 * 由它的响应拦截器校验并在失败时抛错。
 */
export function parseResult(definition: ApiDefinition, raw: any): any {
  const { result } = definition;
  if (!result || !result.data) return raw;
  return get(raw, result.data);
}

export interface ExecuteApiRequestInput extends AssembleRequestInput {
  moduleInterceptors: ModuleInterceptors;
  /** 拦截器表达式上下文（apis / vars / storage / env），由 store 构造后传入 */
  ruleContext: Record<string, any>;
}

/**
 * 发一次页面接口请求。前置 fail 直接抛错，mock 把值当成功数据返回且不发请求；
 * 成功码校验与失败提示在 pageApiClient 的响应拦截器里。
 */
export async function executeApiRequest(input: ExecuteApiRequestInput): Promise<{ data: any; raw: any }> {
  const pendingRequest = assembleRequest(input);
  const short = applyBefore(selectInterceptors(input).before, pendingRequest, input.ruleContext);
  if (short) {
    if (short.kind === 'fail') {
      throw new Error(short.message || '接口被前置拦截器中止');
    }
    // mock 短路：value 直接作为成功 data（视为已就绪，raw 同 data）
    return { data: short.data, raw: short.data };
  }
  const response = await pageApiClient.request(pendingRequest);
  const raw = response?.data ?? response;
  return { data: parseResult(input.definition, raw), raw };
}
