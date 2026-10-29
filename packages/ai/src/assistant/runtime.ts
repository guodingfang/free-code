import type { AiSceneLike } from '../scenes';

/** `/ai/config` 里本模块用到的字段（应用侧的配置对象结构兼容即可） */
export interface AiRuntimeConfig {
  enabled: boolean;
  reason?: string | null;
  scenes?: AiSceneLike[];
  limits?: { maxContextBytes?: number } | null;
  stream?: { heartbeatSeconds?: number } | null;
}

/**
 * 应用层注入的运行环境：共享包不直接依赖各应用的 api / 环境变量。
 * 在应用入口调用一次 `configureAiRuntime`。
 */
export interface AiRuntime {
  /** 读取 `/ai/config`；业务失败返回 null */
  fetchConfig: () => Promise<AiRuntimeConfig | null>;
  accessToken: () => string;
  apiBaseURL?: string;
}

let runtime: AiRuntime | null = null;

export function configureAiRuntime(next: AiRuntime): void {
  runtime = next;
}

export function getAiRuntime(): AiRuntime {
  if (!runtime) throw new Error('AI 运行环境未配置：请在应用入口调用 configureAiRuntime');
  return runtime;
}
