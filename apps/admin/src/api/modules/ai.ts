import { requestClient } from '@/api/request';

/**
 * AI 能力探测（非流）；baseURL 已是 `VITE_BASE_URL`，路径不要再带 `/api`。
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
