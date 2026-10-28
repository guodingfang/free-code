import { requestClient } from '@/api/request';

/**
 * AI 能力探测（非流接口）。
 *
 * 流式对话不在这里：它走 `@free-code/ai/stream` 的 `streamAiChatEvents`
 * （`fetch` + `ReadableStream`，axios 拿不到增量 chunk），与本模块共用同一个 baseURL / token。
 *
 * 路径不带 `/api`：`requestClient` 的 baseURL 已经是 `VITE_BASE_URL`（默认 `/api`），
 * 文档里的 `{baseURL}/api/ai/config` 对应这里的 `/ai/config`。
 */
export namespace AiApi {
  export interface AiConfigScene {
    code: string;
    name: string;
    model: string;
    jsonMode: boolean;
  }

  export interface AiConfig {
    enabled: boolean;
    reason: string | null;
    provider: string;
    defaultModel: string;
    models: string[];
    scenes: AiConfigScene[];
    stream: { heartbeatSeconds: number; timeoutSeconds: number };
    limits: {
      maxInputChars: number;
      maxContextBytes: number;
      dailyRequests: number;
      dailyTokens: number;
    };
  }
}

/** 能力探测：`enabled=false` 时入口禁用并展示 `reason`；返回 `null` 按未启用处理 */
export async function getAiConfigApi(): Promise<AiApi.AiConfig | null> {
  const config = await requestClient.get<AiApi.AiConfig | null>('/ai/config');
  return config ?? null;
}
