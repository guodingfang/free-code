import {
  DEFAULT_ENV,
  isEnvKey,
  readModuleEnv,
  type ApiDefinition,
  type EnvKey,
  type ModuleEnvConfig,
} from '@free-code/types';

/**
 * 环境与地址解析（纯函数）。负责三层里的两层：页面 env → 选多环境 url；
 * 归属模块 envs → 把 `/api` 前缀映射到模块目标服务。第三层 apiPrefix / 代理由组包与 axios 负责。
 */

/**
 * 当前生效环境：页面显式 > VITE_ENV > dev。与拦截器 context 的 env 共用此口径，
 * 否则两处各读 VITE_ENV 会与 dev 回落对不上。
 */
export function resolveActiveEnv(explicit?: string): string {
  const buildEnv = typeof import.meta !== 'undefined' ? (import.meta as any)?.env?.VITE_ENV : undefined;
  return explicit || buildEnv || DEFAULT_ENV;
}

/**
 * 取当前环境的模块配置。**不回退跨环境**：prd 配空就按未配置处理，
 * 否则生产请求会被悄悄改去开发机地址。
 */
export function resolveModuleEnv(
  envs: Partial<Record<EnvKey, ModuleEnvConfig>> | undefined,
  explicit?: string,
): ModuleEnvConfig | undefined {
  if (!envs) return undefined;
  const activeEnv = resolveActiveEnv(explicit);
  return readModuleEnv(envs, isEnvKey(activeEnv) ? activeEnv : DEFAULT_ENV);
}

/**
 * 按模块环境配置改写地址（`/api/xxx` → `http://host/api/xxx`）。
 * 仅 apiPrefix 整段或 `/` 边界命中才改写（避免 `/api` 吞掉 `/apixxx`），
 * 其余情况原样返回，继续走页面 apiPrefix / 代理。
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

/** 历史页面把测试环境 URL 存在 `stgApi`，读时兼容；重新保存后收敛为 `testApi` */
function legacyTestApi(definition: ApiDefinition): string | undefined {
  return (definition as ApiDefinition & { stgApi?: string }).stgApi;
}

/** 依据当前环境在多环境 url 中选取（test/pre/prd），未匹配回退 url（dev 与未知值都走基础地址） */
export function resolveEnvUrl(definition: ApiDefinition, env?: string): string {
  const activeEnv = resolveActiveEnv(env);
  const map: Record<string, string | undefined> = {
    test: definition.testApi ?? legacyTestApi(definition),
    pre: definition.preApi,
    prd: definition.prdApi,
  };
  if (activeEnv && map[activeEnv]) return map[activeEnv] as string;
  return definition.url || '';
}
