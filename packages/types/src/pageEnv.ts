/**
 * 页面部署环境（后端 `pg_page_env` 指针表）。
 * 和模块环境 `EnvKey`（dev / test / pre / prd）是两套枚举：页面环境只描述发布快照部署到哪，
 * 生产键是 `prod`；后端只接受小写原值，传 `TEST` / ` prod` 会直接 1001。
 */
export const PAGE_ENVS = ['test', 'pre', 'prod'] as const;

export type PageEnv = (typeof PAGE_ENVS)[number];

export const PAGE_ENV_LABELS: Record<PageEnv, string> = {
  test: '测试',
  pre: '预发布',
  prod: '生产',
};

export function isPageEnv(value: unknown): value is PageEnv {
  return typeof value === 'string' && (PAGE_ENVS as readonly string[]).includes(value);
}

/**
 * 预览环境：`dev` 是当前工作副本（不生成版本、无需部署），其余与发布环境一致。
 * `/pages/published` 的 env 参数接受这四个值，渲染器不再区分「读工作副本 / 读快照」。
 */
export const PREVIEW_ENVS = ['dev', 'test', 'pre', 'prod'] as const;

export type PreviewEnv = (typeof PREVIEW_ENVS)[number];

export const PREVIEW_ENV_LABELS: Record<PreviewEnv, string> = {
  dev: '开发',
  test: '测试',
  pre: '预发布',
  prod: '生产',
};

export function isPreviewEnv(value: unknown): value is PreviewEnv {
  return typeof value === 'string' && (PREVIEW_ENVS as readonly string[]).includes(value);
}

/**
 * 可预览的环境：开发环境始终可用；其余环境只有被某个版本指向（已部署）时才可预览。
 * `deployedEnvs` 来自 `versions[].envs`（或由它反推的指针），空数组 = 从未发布。
 */
export function resolvePreviewEnvs(deployedEnvs: Iterable<PageEnv>): PreviewEnv[] {
  const deployed = new Set<PageEnv>(deployedEnvs);
  return PREVIEW_ENVS.filter((env) => env === 'dev' || deployed.has(env as PageEnv));
}
