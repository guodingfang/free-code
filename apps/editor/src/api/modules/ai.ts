import { requestClient } from '@/api/request';
import type { WirePage } from '../normalize';
import { withTotal } from '../normalize';

/**
 * AI 助手非流接口（能力探测 / 会话 CRUD）。
 *
 * 流式对话**不在**这里：它走 `@free-code/ai` 的 `streamAiChatEvents`（fetch + ReadableStream，
 * 不能经 axios —— axios 拿不到增量 chunk）。两者共用同一个 baseURL 与 token。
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

  /** 时间字段是服务器本地时间（不带时区），只用于展示与分组，不要当 UTC 解析 */
  export interface Conversation {
    id: string;
    title: string;
    scene: string;
    pageId: string | null;
    lastMessagePreview: string;
    messageCount: number;
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
    createdAt: string;
    updatedAt: string;
    lastMessageAt: string;
  }

  export interface AiMessage {
    id: string;
    role: 'user' | 'assistant';
    scene: string;
    content: string;
    explanation: string | null;
    status: 'final' | 'failed' | 'cancelled';
    model: string | null;
    upstreamModel: string | null;
    promptVersion: string | null;
    finishReason: string | null;
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
    usageEstimated: boolean;
    schemaHash: string | null;
    resultSchemaBytes: number;
    resultType: 'full' | 'raw' | null;
    truncated: boolean;
    reasoningChars: number;
    errorCode: number | null;
    errorMessage: string | null;
    createdAt: string;
    completedAt: string | null;
  }

  export interface ConversationDetail {
    conversation: Conversation;
    messages: AiMessage[];
    hasMore: boolean;
  }

  export interface ConversationListParams {
    page?: number;
    pageSize?: number;
    scene?: string;
    pageId?: string;
  }

  export interface ConversationListResult {
    list: Conversation[];
    total: number;
  }
}

/**
 * 能力探测：`enabled=false` 时入口禁用并展示 `reason`。
 * 返回 `null` = 成功但没有 data（按未启用处理，调用方给兜底文案）。
 */
export async function getAiConfigApi(): Promise<AiApi.AiConfig | null> {
  const config = await requestClient.get<AiApi.AiConfig | null>('/ai/config');
  return config ?? null;
}

/** 会话列表：后端只返回当前用户、按 `lastMessageAt` 倒序；`pageSize` 最大 100 */
export async function listAiConversationsApi(
  params: AiApi.ConversationListParams = {},
): Promise<AiApi.ConversationListResult> {
  const wire = await requestClient.post<WirePage<AiApi.Conversation> | null>('/ai/conversations/list', {
    page: params.page ?? 1,
    pageSize: Math.min(params.pageSize ?? 20, 100),
    ...(params.scene ? { scene: params.scene } : {}),
    ...(params.pageId ? { pageId: params.pageId } : {}),
  });
  return withTotal(wire);
}

/** 会话详情：只返回最近 200 条消息（正序）；`hasMore=true` 时前端只能提示「更早消息不展示」 */
export async function getAiConversationDetailApi(conversationId: string): Promise<AiApi.ConversationDetail | null> {
  return requestClient.get<AiApi.ConversationDetail | null>('/ai/conversations/detail', {
    params: { id: conversationId },
  });
}

/** 改名（标题 1–100 字，长度由调用方校验）；成功返回 true */
export async function renameAiConversationApi(conversationId: string, title: string): Promise<boolean> {
  await requestClient.post('/ai/conversations/rename', { id: conversationId, title });
  return true;
}

/** 软删；成功返回 true。删除的是当前会话时由调用方清空聊天 */
export async function deleteAiConversationApi(conversationId: string): Promise<boolean> {
  await requestClient.post('/ai/conversations/delete', { id: conversationId });
  return true;
}
