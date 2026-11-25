import type {
  AgentConversation,
  AgentConversationCreatePayload,
  AgentConversationDetail,
  AgentConversationGroup,
  AgentConversationGroupDeleteResult,
  AgentConversationGroupListResult,
  AgentConversationListQuery,
  AgentConversationListResult,
  AgentRun,
} from '@free-code/ai/agent';
import {
  toAgentConversation,
  toAgentConversationDetail,
  toAgentConversationGroup,
  toAgentConversationGroupDeleteResult,
  toAgentConversationGroupList,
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
    // 不传 groupId = 全部（含未分组）；传不存在的分组后端返回空列表，不是错误
    ...(query.groupId ? { groupId: query.groupId } : {}),
    ...(query.includeArchived ? { includeArchived: true } : {}),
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

/* ─────────────────────────── 会话整理 ─────────────────────────── */

/**
 * 重命名会话。返回更新后的完整会话，**但 `updatedAt` 不会变**——
 * 后端刻意如此：列表按 updatedAt 倒序，改名若刷新时间会让会话跳到最顶部。
 * 所以调用方只替换标题，绝不能拿它重排列表。
 */
export async function renameAgentConversationApi(id: string, title: string): Promise<AgentConversation | null> {
  const wire = await requestClient.post<Record<string, unknown> | null>('/agent/conversations/rename', { id, title });
  return toAgentConversation(wire);
}

/**
 * 归档 / 取消归档：**显式给目标状态**，不是 toggle。
 * 网络重试或双击会重放请求，toggle 语义会让状态来回翻转。
 */
export async function archiveAgentConversationApi(id: string, archived: boolean): Promise<AgentConversation | null> {
  const wire = await requestClient.post<Record<string, unknown> | null>('/agent/conversations/archive', {
    id,
    archived,
  });
  return toAgentConversation(wire);
}

/** 软删：幂等，重复调用同样成功；删除后详情返回 1100 */
export async function deleteAgentConversationApi(id: string): Promise<{ id: string; deleted: boolean } | null> {
  const wire = await requestClient.post<Record<string, unknown> | null>('/agent/conversations/delete', { id });
  const deletedId = wire && typeof wire.id === 'string' ? wire.id : '';
  if (!deletedId) return null;
  return { id: deletedId, deleted: wire?.deleted === true };
}

/** 移动到分组：`groupId` 传 null / 缺省 = 移回未分组 */
export async function moveAgentConversationApi(id: string, groupId: string | null): Promise<AgentConversation | null> {
  const wire = await requestClient.post<Record<string, unknown> | null>('/agent/conversations/move', { id, groupId });
  return toAgentConversation(wire);
}

/* ─────────────────────────── 会话分组 ─────────────────────────── */

/**
 * 分组端点前缀是 `/agent/conversation-groups`，**不是** `/conversations/groups`
 * ——后者会和 `GET /conversations/{id}` 的路径变量冲突。
 */

export async function listAgentConversationGroupsApi(): Promise<AgentConversationGroupListResult> {
  const wire = await requestClient.post<Record<string, unknown> | null>('/agent/conversation-groups/list', {});
  return toAgentConversationGroupList(wire);
}

export async function createAgentConversationGroupApi(name: string): Promise<AgentConversationGroup | null> {
  const wire = await requestClient.post<Record<string, unknown> | null>('/agent/conversation-groups/create', { name });
  return toAgentConversationGroup(wire);
}

export async function renameAgentConversationGroupApi(
  id: string,
  name: string,
): Promise<AgentConversationGroup | null> {
  const wire = await requestClient.post<Record<string, unknown> | null>('/agent/conversation-groups/update', {
    id,
    name,
  });
  return toAgentConversationGroup(wire);
}

/** 重排：必须传**完整的新顺序 ids**；返回重排后的完整列表，可直接替换本地缓存 */
export async function reorderAgentConversationGroupsApi(ids: string[]): Promise<AgentConversationGroupListResult> {
  const wire = await requestClient.post<Record<string, unknown> | null>('/agent/conversation-groups/reorder', { ids });
  return toAgentConversationGroupList(wire);
}

/** 删除分组：**不级联删会话**，组内会话回到未分组（用返回的 movedConversationIds 清本地 groupId） */
export async function deleteAgentConversationGroupApi(id: string): Promise<AgentConversationGroupDeleteResult | null> {
  const wire = await requestClient.post<Record<string, unknown> | null>('/agent/conversation-groups/delete', { id });
  return toAgentConversationGroupDeleteResult(wire);
}
