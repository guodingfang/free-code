import type {
  AgentConversation,
  AgentConversationCreatePayload,
  AgentConversationDetail,
  AgentConversationListQuery,
  AgentConversationListResult,
  AgentRun,
} from '@free-code/ai/agent';
import {
  toAgentConversation,
  toAgentConversationDetail,
  toAgentConversationList,
  toAgentRun,
} from '@free-code/ai/agent';
import { requestClient } from '@/api/request';

/**
 * Agent 服务的非流接口；流式走 `@free-code/ai/agent` 的 `streamAgentRunEvents`（axios 拿不到增量 chunk）。
 *
 * 不接 `POST /agent/runs`（同步长请求会被网关掐断）与 `approve` / `publish`：
 * Agent 只产草稿，写页面统一走「应用到画布」+ 编辑器顶栏的保存 / 发布，
 * 否则同一次修改会有两条写入路径，页面名与版本指针也会被两边各写一次。
 *
 * 注意：`run.completed` / `run.failed` / `cancel` 只回 `{ id, status }` 片段，
 * 完整 Run（steps / result.artifacts）必须靠 `getAgentRunApi` 再取一次。
 */

/** Run 与 Run 历史都只返回当前用户自己的数据，越权是 404 */
export async function getAgentRunApi(runId: string): Promise<AgentRun | null> {
  const wire = await requestClient.get<Record<string, unknown> | null>(`/agent/runs/${encodeURIComponent(runId)}`);
  return toAgentRun(wire);
}

/** 只对正在运行的 SSE 有效；409（无可取消任务）由调用方吞掉 */
export async function cancelAgentRunApi(runId: string): Promise<void> {
  await requestClient.post(`/agent/runs/${encodeURIComponent(runId)}/cancel`);
}

/** 新建会话；`title` / `pageId` 都可选，后端会用 goal 兜底标题 */
export async function createAgentConversationApi(
  payload: AgentConversationCreatePayload = {},
): Promise<AgentConversation | null> {
  const wire = await requestClient.post<Record<string, unknown> | null>('/agent/conversations', {
    ...(payload.title ? { title: payload.title } : {}),
    ...(payload.pageId ? { pageId: payload.pageId } : {}),
  });
  return toAgentConversation(wire);
}

export async function listAgentConversationsApi(
  query: AgentConversationListQuery = {},
): Promise<AgentConversationListResult> {
  const wire = await requestClient.post<Record<string, unknown> | null>('/agent/conversations/list', {
    page: query.page ?? 1,
    pageSize: Math.min(query.pageSize ?? 20, 100),
  });
  return toAgentConversationList(wire);
}

/** 会话详情：`{ conversation, messages }`；打开会话后还要用 `conversation.lastRunId` 取回完整 Run */
export async function getAgentConversationApi(conversationId: string): Promise<AgentConversationDetail | null> {
  const wire = await requestClient.get<Record<string, unknown> | null>(
    `/agent/conversations/${encodeURIComponent(conversationId)}`,
  );
  return toAgentConversationDetail(wire);
}
