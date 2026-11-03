/**
 * 部署环境唯一事实源：模块 envs、页面 env、valueByEnv 共用这一份键与标签。
 * 运行时口径：页面显式 env > 构建期 VITE_ENV > DEFAULT_ENV。
 */
export const ENV_KEYS = ['dev', 'test', 'pre', 'prd'] as const;

export type EnvKey = (typeof ENV_KEYS)[number];

/** 页面未显式选择且构建期 VITE_ENV 缺失时的运行时缺省环境 */
export const DEFAULT_ENV: EnvKey = 'dev';

export const ENV_LABELS: Record<EnvKey, string> = {
  dev: '开发环境',
  test: '测试环境',
  pre: '预发布环境',
  prd: '生产环境',
};

export const ENV_SHORT_LABELS: Record<EnvKey, string> = {
  dev: '开发',
  test: '测试',
  pre: '预发布',
  prd: '生产',
};

/**
 * 读取某个环境的模块配置。历史数据把测试环境存在 `stg` 键下；
 * 读时兼容旧键，模块下次保存 envs 后会收敛成 `test`。
 */
export function readModuleEnv<T>(envs: Partial<Record<EnvKey, T>> | undefined, envKey: EnvKey): T | undefined {
  if (!envs) return undefined;
  const current = envs[envKey];
  if (current !== undefined) return current;
  return envKey === 'test' ? (envs as Record<string, T | undefined>).stg : undefined;
}

export function isEnvKey(value: unknown): value is EnvKey {
  return typeof value === 'string' && (ENV_KEYS as readonly string[]).includes(value);
}
