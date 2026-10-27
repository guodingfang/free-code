/**
 * 部署环境（唯一事实源）。
 *
 * 模块 envs、页面 config.props.env、拦截器分环境取值（valueByEnv）共用这一份键与标签，
 * 不要在 admin / editor 里各写一套。运行时口径见 @free-code/store 的 resolveActiveEnv：
 * 页面显式 env > 构建期 VITE_ENV > DEFAULT_ENV。
 */
export const ENV_KEYS = ['dev', 'stg', 'pre', 'prd'] as const;

export type EnvKey = (typeof ENV_KEYS)[number];

/** 页面未显式选择且构建期 VITE_ENV 缺失时的运行时缺省环境 */
export const DEFAULT_ENV: EnvKey = 'dev';

export const ENV_LABELS: Record<EnvKey, string> = {
  dev: '开发环境',
  stg: '测试环境',
  pre: '预发布环境',
  prd: '生产环境',
};

export const ENV_SHORT_LABELS: Record<EnvKey, string> = {
  dev: '开发',
  stg: '测试',
  pre: '预发布',
  prd: '生产',
};

export function isEnvKey(value: unknown): value is EnvKey {
  return typeof value === 'string' && (ENV_KEYS as readonly string[]).includes(value);
}
