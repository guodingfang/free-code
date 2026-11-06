/** 旧接口 AiChatRequest 保留：`/ai` 演示页不传 props 时走 mock；真实后端走 AiChatStreamRequest */
import type { AiStreamDone, AiStreamEvent } from './stream/types';
import type { PagePlan, PagePlanVO, PlanConfidence } from './plan/types';

export type AiChatRole = 'user' | 'assistant';

export type AiChatStatus = 'pending' | 'planning' | 'streaming' | 'done' | 'error' | 'cancelled';

export interface AiChatIssue {
  level: 'error' | 'warning';
  code: string;
  message: string;
  elementId?: string;
  elementType?: string;
  path?: string;
}

export interface AiChatDiffEntry {
  type: string;
  name: string;
  added: number;
  modified: number;
  deleted: number;
}

export interface AiChatDiffSummary {
  added: number;
  modified: number;
  deleted: number;
  byType: AiChatDiffEntry[];
  /** AI 改了但本期不会应用的部分（页面变量/字典/页面配置等） */
  ignored?: string[];
}

export interface AiChatValidation {
  ok: boolean;
  errors: AiChatIssue[];
  warnings: AiChatIssue[];
  diff?: AiChatDiffSummary;
  stats?: { elements: number; maxDepth: number };
  /** 后端给出的组件契约覆盖度，仅提示校验强度 */
  catalogCoverage?: PlanConfidence;
}

/** 校验器返回的 schema 是归一化后的结构，不是模型原始 JSON */
export interface AiChatValidationResult {
  validation: AiChatValidation;
  schema?: Record<string, unknown>;
}

export interface AiChatApplyPayload {
  schema: Record<string, unknown>;
  rawSchema: Record<string, unknown>;
  truncated: boolean;
  validation: AiChatValidation;
  done: AiStreamDone;
}

export type AiChatApplyHandler = (
  payload: AiChatApplyPayload,
) => Promise<{ ok: boolean; message?: string } | void> | { ok: boolean; message?: string } | void;

export type AiChatValidateResult = (done: AiStreamDone, context: { signal: AbortSignal }) => AiChatValidationResult;

/**
 * 规划卡片的状态：等待确认 → 生成中 → 已生成。
 * 放弃 / 已被新版替代是终态；生成失败会退回 awaiting 供重试，再规划期间停在 replanning。
 */
export type AiChatPlanState = 'awaiting' | 'replanning' | 'generating' | 'generated' | 'rejected' | 'superseded';

/**
 * 一次规划会话。`generate` 接收用户编辑后的 Plan（整份覆盖），返回生成流的异步迭代器；
 * 确认 / 驳回等后端调用由调用方在闭包里完成，聊天组件不感知具体接口。
 */
export interface AiChatPlanSession {
  plan: PagePlanVO;
  generate: (plan: PagePlan, context: { signal: AbortSignal }) => AsyncIterable<AiStreamEvent>;
  reject?: () => Promise<void> | void;
}

/** 先规划后生成：返回 null 表示本次不走规划（调用方按普通流处理） */
export type AiChatPlanRequest = (
  content: string,
  context: { signal: AbortSignal; assistantMessageId: string },
) => Promise<AiChatPlanSession | null>;

/** 用户在 Plan 卡片上补充问题答案 / 其他要求后发起的再规划 */
export interface AiChatReplanPayload {
  planId: string;
  /** 用户在卡片上编辑后的 Plan（summary / sections） */
  basePlan: PagePlan;
  /** 与上一版 openQuestions 同序；空串表示未回答 */
  answers: string[];
  /** 其他补充要求 */
  feedback: string;
}

export type AiChatReplanRequest = (
  payload: AiChatReplanPayload,
  context: { signal: AbortSignal; assistantMessageId: string },
) => Promise<AiChatPlanSession | null>;

export interface AiChatMessage {
  id: string | number;
  role: AiChatRole;
  content: string;
  avatar?: string;
  loading?: boolean;

  status?: AiChatStatus;
  /** reasoning 增量累积 */
  reasoning?: string;
  reasoningOpen?: boolean;
  reasoningChars?: number;
  error?: string;
  errorRetryable?: boolean;
  /** parseOk=false：content 是模型原始输出，需按原文展示 */
  rawMode?: boolean;

  /** done 事件原文（markRaw 后挂载） */
  done?: AiStreamDone;
  validation?: AiChatValidation;
  schema?: Record<string, unknown>;
  rawSchema?: Record<string, unknown>;
  applied?: boolean;
  applyError?: string;
  /** 会话历史回放的消息：不提供「应用」入口 */
  historical?: boolean;
  conversationId?: string;
  assistantMessageId?: string;

  /** P1：本条消息对应的规划；确认后才开始生成 */
  plan?: PagePlanVO;
  planState?: AiChatPlanState;
  /** 生成与驳回的闭包，只存在于当前会话，不参与历史回放 */
  planSession?: AiChatPlanSession;
  /** 再规划失败后的重试入口：只存在于当前会话，不参与历史回放 */
  replan?: { source: AiChatMessage; payload: AiChatReplanPayload };
}

/** 旧纯文本回复源：Promise<string> 一次性，ReadableStream 流式 */
export type AiChatRequest = (content: string, signal: AbortSignal) => Promise<string> | ReadableStream<Uint8Array>;

/** 新流式回复源：调用方组装真实请求，组件不关心传输细节 */
export type AiChatStreamRequest = (
  content: string,
  context: { signal: AbortSignal; assistantMessageId: string },
) => AsyncIterable<AiStreamEvent>;

export interface AiChatPromptItem {
  key: string | number;
  label?: string;
  description?: string;
  prompt: string;
}

export interface AiChatWelcome {
  title?: string;
  description?: string;
  extra?: string;
}

export interface AiChatProps {
  /** 不传则使用内置 mock 流式回复 */
  request?: AiChatRequest;
  /** 真实后端流式请求；优先于 request */
  streamRequest?: AiChatStreamRequest;
  /** P1 规划请求；提供后先出规划卡片，用户确认才走生成 */
  planRequest?: AiChatPlanRequest;
  /** 再规划请求；不传则卡片不显示「补充后重新规划」 */
  replanRequest?: AiChatReplanRequest;
  /** 不传则结果不可应用 */
  validateResult?: AiChatValidateResult;
  /** 不传则不展示「应用」按钮 */
  applyHandler?: AiChatApplyHandler;

  placeholder?: string;
  userAvatar?: string;
  assistantAvatar?: string;
  maxHeight?: string;
  /** 入口不可用（未登录 / AI 未启用） */
  disabled?: boolean;
  disabledReason?: string;
  /** 输入框上方提示，如「将优先修改选中元素：表格」 */
  contextHint?: string;
  applyLabel?: string;

  welcome?: AiChatWelcome;
  prompts?: AiChatPromptItem[];
}
