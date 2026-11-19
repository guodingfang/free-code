/**
 * Agent 服务（`/api/agent/**`）的域类型：后端是 snake_case，这一层只描述收敛后的形状，
 * 传输态的 Wire 类型放在 normalize.ts 内部，不对外扩散。
 */

import type { AgentResult, AgentResultKind, AgentResultSummary } from './result';

export type AgentRunStatus = 'running' | 'succeeded' | 'failed' | 'cancelled';

export const AGENT_RUN_STATUSES: readonly AgentRunStatus[] = ['running', 'succeeded', 'failed', 'cancelled'];

/** 文档 §8 的工具名；未知工具保留原字符串，展示层回落原文 */
export type AgentTool =
  | 'get_page'
  | 'search_knowledge'
  | 'list_components'
  | 'list_metrics'
  | 'plan_page'
  | 'confirm_plan'
  | 'generate_page'
  /** 页面修改快速路径：不重新规划，直接改当前页 */
  | 'modify_page';

/** 步骤状态与 Run 状态同一套枚举，但后端可能给未知值，按 string 收 */
export interface AgentStep {
  index: number;
  tool: string;
  status: string;
  detail: string | null;
  /** 文档写作 latency_ms；缺省为 null */
  latencyMs: number | null;
}

export interface AgentRun {
  id: string;
  userId: string;
  goal: string;
  pageId: string | null;
  status: AgentRunStatus;
  steps: AgentStep[];
  /** `{ kind, summary, artifacts }`；细节见 result.ts，旧形状会被归一 */
  result: AgentResult | null;
  answer: string;
  /** true 表示还没保存：succeeded ≠ 已保存 */
  approvalRequired: boolean;
  savedPageId: string | null;
  published: boolean;
  /** ISO 8601 UTC */
  createdAt: string;
  error: string | null;
}

/**
 * 运行模式。`auto`（后端默认）按目标里的动词判断走整页生成还是局部修改；
 * create / modify 用于强制覆盖。前端只在「独立生成」时强制 create，其余交给 auto。
 */
export type AgentRunMode = 'auto' | 'create' | 'modify';

/** SSE / 同步执行共用的请求体；pageId 只在用户显式选择「基于当前页」时才带 */
export interface AgentStartPayload {
  goal: string;
  pageId?: string;
  /** 带上它就是多轮：后端读最近 10 条消息 + 上一轮 PageSchema 作为生成基线 */
  conversationId?: string;
  /** 当前画布快照：modify 模式的改动基线。**只在会话首轮传**，后续轮次由后端用上一轮结果 */
  pageSchema?: unknown;
  /**
   * 工作副本版本号。**前端暂不传**：它只用于 approve 的版本冲突校验，而编辑器目前
   * 不跟踪工作副本 version；等编辑器记录版本号后再带上，现在传错只会制造假冲突。
   */
  baseVersion?: number;
  mode?: AgentRunMode;
}

/** 多轮会话；`lastRunId` 是最近一轮，打开会话时用它取回完整 Run（含 result.artifacts） */
export interface AgentConversation {
  id: string;
  title: string;
  pageId: string | null;
  lastRunId: string | null;
  createdAt: string;
  updatedAt: string;
}

/** 会话消息：后端只保证 role + content；assistant 消息另外带该轮结果的摘要快照 */
export interface AgentConversationMessage {
  id: string;
  role: 'user' | 'assistant' | string;
  content: string;
  createdAt: string;
  /** 这一轮对应的 Run；有它才能回看当轮 `result.artifacts.schema` 并应用到画布 */
  runId?: string;
  /** 与 `run.result.agent.kind` 一致；仅 assistant 消息有，升级前的历史消息没有 */
  kind?: AgentResultKind;
  /** 该轮摘要快照：**不请求 Run 也能渲染气泡卡片** */
  summary?: AgentResultSummary;
  /** 该轮终态：历史里直接区分成功 / 失败 / 中断 */
  runStatus?: AgentRunStatus;
}

export interface AgentConversationDetail {
  conversation: AgentConversation;
  messages: AgentConversationMessage[];
  /**
   * 最近一轮 Run 的状态（只在详情返回，列表没有）。
   * 用它预判要不要轮询，不必先 `GET /runs/{id}` 探状态；`undefined` = 还没有 Run。
   */
  lastRunStatus?: AgentRunStatus;
}

export interface AgentConversationListQuery {
  page?: number;
  pageSize?: number;
}

export interface AgentConversationListResult {
  list: AgentConversation[];
  total: number;
  page: number;
  pageSize: number;
}

export interface AgentConversationCreatePayload {
  title?: string;
  pageId?: string | null;
}

export interface AgentRunStarted {
  runId: string;
  goal: string;
  /** 原样回传请求里的 conversationId；独立运行时为 null */
  conversationId?: string | null;
}

export interface AgentRunFailure {
  /** 后端在失败事件里显式给出；缺省时才回落 `run.id` */
  runId?: string;
  /** 信封里的业务码；0 / 缺省表示未给出 */
  code?: number;
  /** 后端原文，可能为空，展示层结合 code 兜底 */
  message: string;
  /** `data` 是完整 AgentRun 时可解析出来，用于失败态继续展示目标与步骤 */
  run?: AgentRun;
}

export type AgentStreamEvent =
  | { type: 'started'; data: AgentRunStarted }
  | { type: 'step'; data: AgentStep }
  | { type: 'completed'; data: AgentRun }
  | { type: 'failed'; data: AgentRunFailure };
