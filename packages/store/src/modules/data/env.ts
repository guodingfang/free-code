import { DEFAULT_ENV, isEnvKey, type ApiDefinition, type EnvKey, type ModuleEnvConfig } from '@free-code/types';

/**
 * 环境与地址解析（纯函数，无 Pinia 依赖）。
 *
 * 页面接口的「最终打到哪个地址」由三层叠加决定，这里只负责其中与环境有关的两层：
 * 1. 页面配置的 env → 选接口的多环境 url（stg/pre/prd，缺省回落基础 url）；
 * 2. 归属模块的 envs → 把 `/api/xxx` 前缀映射成模块配置的目标服务地址。
 * 页面 apiPrefix / 构建期代理是第三层，由请求组包（requestPipeline）与 axios 负责。
 */

/**
 * 当前生效环境：页面显式 env > 构建期 VITE_ENV > dev。
 * resolveEnvUrl 与拦截器表达式（data.ts 的 buildRuleContext.env）共用这一口径 ——
 * 两处各自读 VITE_ENV 时，页面「默认」与 dev 回落容易对不上。
 */
export function resolveActiveEnv(explicit?: string): string {
  const buildEnv = typeof import.meta !== 'undefined' ? (import.meta as any)?.env?.VITE_ENV : undefined;
  return explicit || buildEnv || DEFAULT_ENV;
}

/**
 * 取当前环境下的模块配置。
 *
 * **不做跨环境回退**：prd 配了但字段为空（真实数据里 stg/pre/prd 就是空对象）时按「未配置」
 * 处理，而不是借用 dev 的大屏地址 —— 否则发到生产的请求会被悄悄改去开发机。
 */
export function resolveModuleEnv(
  envs: Partial<Record<EnvKey, ModuleEnvConfig>> | undefined,
  explicit?: string,
): ModuleEnvConfig | undefined {
  if (!envs) return undefined;
  const activeEnv = resolveActiveEnv(explicit);
  return envs[isEnvKey(activeEnv) ? activeEnv : DEFAULT_ENV];
}

/**
 * 按模块环境配置把请求地址映射到目标服务：`/api/xxx` + `{ apiPrefix: '/api', baseUrl: 'http://host/api' }`
 * → `http://host/api/xxx`。
 *
 * 只有 **apiPrefix 命中（整段或层级边界）** 才改写：模块里没配前缀、后缀不吻合、url 本身是绝对地址
 * 的情况一律原样返回，继续走页面 apiPrefix / 构建期代理这套既有规则。
 * 匹配按 `/` 边界，避免 `/api` 把 `/apixxx` 也吞掉。
 */
export function applyModuleEnvUrl(url: string, envConfig?: ModuleEnvConfig): string {
  if (!url || !envConfig?.apiPrefix || !envConfig.baseUrl) return url;
  const prefix = envConfig.apiPrefix.replace(/\/+$/, '');
  if (!prefix) return url;
  if (url !== prefix && !url.startsWith(`${prefix}/`)) return url;
  const base = envConfig.baseUrl.replace(/\/+$/, '');
  return base + url.slice(prefix.length);
}

/** 当前请求的模块归属：reference 数据源用它自己的模块；自建接口用页面的归属模块 */
export function resolveRequestModuleId(
  pageModuleId: string | undefined,
  definition: ApiDefinition,
): string | undefined {
  if (definition.source?.mode === 'reference' && definition.source.moduleId) return definition.source.moduleId;
  return pageModuleId;
}

/** 依据当前环境在多环境 url 中选取（stg/pre/prd），未匹配回退 url（dev 与未知值都走基础地址） */
export function resolveEnvUrl(definition: ApiDefinition, env?: string): string {
  const activeEnv = resolveActiveEnv(env);
  const map: Record<string, string | undefined> = {
    stg: definition.stgApi,
    pre: definition.preApi,
    prd: definition.prdApi,
  };
  if (activeEnv && map[activeEnv]) return map[activeEnv] as string;
  return definition.url || '';
}
