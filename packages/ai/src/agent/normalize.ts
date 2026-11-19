/**
 * Agent 传输态（snake_case）→ 域类型（camelCase）唯一入口：REST 与 SSE 共用，
 * 调用点不再各自处理 `saved_page_id` / `latency_ms` / `last_run_id` 这类字段名。
 */

import { AGENT_RUN_STATUSES } from './types';
import type {
  AgentConversation,
  AgentConversationDetail,
  AgentConversationListResult,
  AgentConversationMessage,
  AgentRun,
  AgentRunStatus,
  AgentStep,
} from './types';
import { AGENT_RESULT_KINDS, normalizeSummary, toAgentResult } from './result';
import type { AgentResultKind } from './result';

/** 后端字段名与直觉不一致的地方集中在这里；REST / SSE 都可能缺字段，故全部可选 */
export interface AgentStepWire {
  index?: number | string | null;
  tool?: string | null;
  status?: string | null;
  detail?: string | null;
  latency_ms?: number | string | null;
}

export interface AgentRunWire {
  id?: string | number | null;
  user_id?: string | number | null;
  goal?: string | null;
  page_id?: string | number | null;
  status?: string | null;
  steps?: AgentStepWire[] | null;
  result?: unknown;
  answer?: string | null;
  approval_required?: boolean | null;
  saved_page_id?: string | number | null;
  published?: boolean | null;
  created_at?: string | null;
  error?: string | null;
}

/** 后端 Long 序列化既可能是 number 也可能是 string；统一成 string 才不会有精度问题 */
function toId(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value);
}

/** 可空 id：空串收敛回 null，`savedPageId !== null` 才是「已保存」 */
function toNullableId(value: unknown): string | null {
  const id = toId(value);
  return id ? id : null;
}

function toNumber(value: unknown): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function toText(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

/** 未知状态落 failed：宁可让用户重试，也不要停在「执行中」永远转圈 */
export function toAgentRunStatus(value: unknown): AgentRunStatus {
  if (typeof value === 'string' && (AGENT_RUN_STATUSES as readonly string[]).includes(value)) {
    return value as AgentRunStatus;
  }
  console.warn(`[Agent] 未知运行状态：${String(value)}，按 failed 处理`);
  return 'failed';
}

export function toAgentStep(raw: AgentStepWire | null | undefined, fallbackIndex = 0): AgentStep {
  return {
    index: typeof raw?.index === 'number' ? raw.index : toNumber(raw?.index) || fallbackIndex,
    tool: toText(raw?.tool),
    status: toText(raw?.status),
    detail: typeof raw?.detail === 'string' && raw.detail ? raw.detail : null,
    latencyMs: raw?.latency_ms === null || raw?.latency_ms === undefined ? null : toNumber(raw.latency_ms),
  };
}

function toAgentSteps(raw: AgentStepWire[] | null | undefined): AgentStep[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((step, index) => toAgentStep(step, index + 1)).sort((first, second) => first.index - second.index);
}

/**
 * Run → 域类型。`run.completed` / `run.failed` 只下发 `{ id, status }` 这类片段，
 * 所以缺字段时给安全默认值，由调用方再用 `GET /runs/{id}` 补全。
 */
export function toAgentRun(raw: AgentRunWire | null | undefined): AgentRun | null {
  if (!raw || typeof raw !== 'object') return null;
  const id = toId(raw.id);
  if (!id) return null;
  return {
    id,
    userId: toId(raw.user_id),
    goal: toText(raw.goal),
    pageId: toNullableId(raw.page_id),
    status: toAgentRunStatus(raw.status),
    steps: toAgentSteps(raw.steps),
    result: toAgentResult(raw.result),
    answer: toText(raw.answer),
    approvalRequired: raw.approval_required === true,
    savedPageId: toNullableId(raw.saved_page_id),
    published: raw.published === true,
    createdAt: toText(raw.created_at),
    error: toText(raw.error) || null,
  };
}

function toListPage(raw: Record<string, unknown> | null | undefined, size: number) {
  return {
    total: toNumber(raw?.total),
    page: toNumber(raw?.page) || 1,
    pageSize: toNumber(raw?.pageSize) || size,
  };
}

export interface AgentConversationWire {
  id?: string | number | null;
  title?: string | null;
  page_id?: string | number | null;
  last_run_id?: string | number | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface AgentConversationMessageWire {
  id?: string | number | null;
  role?: string | null;
  content?: string | null;
  created_at?: string | null;
  run_id?: string | number | null;
  runId?: string | number | null;
  /** assistant 消息的结果摘要（与 result.agent 同源），升级前的历史消息没有 */
  kind?: string | null;
  summary?: Record<string, unknown> | null;
  run_status?: string | null;
  runStatus?: string | null;
}

export interface AgentConversationListWire {
  list?: AgentConversationWire[] | null;
  total?: number | string | null;
  page?: number | string | null;
  pageSize?: number | string | null;
}

export function toAgentConversation(raw: AgentConversationWire | null | undefined): AgentConversation | null {
  const id = toId(raw?.id);
  if (!id) return null;
  return {
    id,
    title: toText(raw?.title),
    pageId: toNullableId(raw?.page_id),
    lastRunId: toNullableId(raw?.last_run_id),
    createdAt: toText(raw?.created_at),
    updatedAt: toText(raw?.updated_at) || toText(raw?.created_at),
  };
}

export function toAgentConversationList(
  raw: AgentConversationListWire | null | undefined,
): AgentConversationListResult {
  const list = Array.isArray(raw?.list)
    ? raw.list.map((item) => toAgentConversation(item)).filter((item): item is AgentConversation => item !== null)
    : [];
  return { list, ...toListPage(raw as Record<string, unknown> | null | undefined, list.length) };
}

export function toAgentConversationMessage(
  raw: AgentConversationMessageWire | null | undefined,
): AgentConversationMessage | null {
  if (!raw || typeof raw !== 'object') return null;
  const role = toText(raw.role);
  const content = toText(raw.content);
  if (!role || !content) return null;
  const runId = toNullableId(raw.run_id ?? raw.runId);
  const kind = toResultKind(raw.kind);
  const runStatus = toKnownRunStatus(raw.run_status ?? raw.runStatus);
  const summary = raw.summary && typeof raw.summary === 'object' ? normalizeSummary(raw.summary) : undefined;
  return {
    id: toId(raw.id),
    role,
    content,
    createdAt: toText(raw.created_at),
    ...(runId ? { runId } : {}),
    ...(kind ? { kind } : {}),
    ...(summary ? { summary } : {}),
    ...(runStatus ? { runStatus } : {}),
  };
}

/** kind 只在已知枚举内才带上：未知值留给调用方按「没有摘要」处理 */
function toResultKind(value: unknown): AgentResultKind | undefined {
  const text = toText(value);
  return text && (AGENT_RESULT_KINDS as readonly string[]).includes(text) ? (text as AgentResultKind) : undefined;
}

/**
 * 历史消息的 `run_status` 是「已知则带上」的软归一：
 * 不能复用 toAgentRunStatus——那个为兼容老 Run 会把未知值降级成 failed 并打日志。
 */
function toKnownRunStatus(value: unknown): AgentRunStatus | undefined {
  const text = toText(value);
  return text && (AGENT_RUN_STATUSES as readonly string[]).includes(text) ? (text as AgentRunStatus) : undefined;
}

/** 会话详情：后端只保证 `{ conversation, messages }`，缺字段时给空结构而不是抛错 */
export function toAgentConversationDetail(raw: unknown): AgentConversationDetail | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const record = raw as Record<string, unknown>;
  const conversation = toAgentConversation(record.conversation as AgentConversationWire | null | undefined);
  if (!conversation) return null;
  const messages = Array.isArray(record.messages)
    ? record.messages
        .map((item) => toAgentConversationMessage(item as AgentConversationMessageWire))
        .filter((item): item is AgentConversationMessage => item !== null)
    : [];
  const lastRunStatus = toKnownRunStatus(record.last_run_status ?? record.lastRunStatus);
  return { conversation, messages, ...(lastRunStatus ? { lastRunStatus } : {}) };
}
