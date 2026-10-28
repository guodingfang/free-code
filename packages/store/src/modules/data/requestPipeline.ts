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
 * 页面接口的请求管线（纯函数，无 Pinia 依赖）。
 *
 * 一次页面接口请求的完整顺序都在这里：
 * 组包（`assembleRequest`）→ 选链（`selectInterceptors`）→ 前置拦截（可 mock/fail 短路）
 * → 发包 → 取数据字段（`parseResult`）。
 *
 * 只有**表达式上下文**由调用方传入：规则里可以引用 `apis / vars / storage / env`，
 * 那部分来自 Pinia（data.ts 的 `buildRuleContext`），本模块不自己构造。
 * 页面接口的凭证也只来自配置（接口头 / 拦截器 setHeader）—— pageApiClient 不碰平台登录态。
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
  // 未配置（当前环境是空对象、或页面没有归属模块）时完全退回页面级配置，行为与过去一致。
  const requestModuleId = resolveRequestModuleId(pageModuleId, definition);
  const moduleEnv = resolveModuleEnv(requestModuleId ? moduleEnvs[requestModuleId] : undefined, requestConfig.env);

  return {
    url: applyModuleEnvUrl(resolveEnvUrl(definition, requestConfig.env), moduleEnv),
    // 模块把 url 映射成绝对地址后 baseURL 不再参与拼接（axios 对绝对 url 直接忽略）；
    // 页面 apiPrefix 仍保留，作为「模块没配这个环境」时的回退。
    baseURL: requestConfig.apiPrefix || undefined,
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
 * 从响应包络里取数据字段。
 *
 * **成功码校验不在这里**：`assembleRequest` 把接口配置的 `result` 映射随请求带给
 * `@free-code/utils` 的 pageApiClient，由它的响应拦截器统一校验（不通过就弹提示并抛错，
 * 这里根本走不到）。本函数只负责取 `data` 字段。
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
 * 发一次页面接口请求（组包 → 选链 → 前置拦截 → 发包 → 取数据字段）。
 *
 * 前置规则命中 `fail` 直接抛错（走加载失败路径）；命中 `mock` 把值当成功数据返回，不发请求。
 * 失败提示与成功码校验在 pageApiClient 的响应拦截器里（见 `@free-code/utils` 的 pageApiRequest.ts）。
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
