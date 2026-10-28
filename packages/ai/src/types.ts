/**
 * AI 对话组件类型定义。
 * 旧接口 AiChatRequest 保留：`/ai` 演示页不传 props 时走 mock；真实后端走 AiChatStreamRequest。
 */
import type { AiStreamDone, AiStreamEvent } from './stream/types';

export type AiChatRole = 'user' | 'assistant';

export type AiChatStatus = 'pending' | 'streaming' | 'done' | 'error' | 'cancelled';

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
