/**
 * AI 对话组件的类型定义。
 *
 * 旧接口（`AiChatRequest`）保留：`/ai` 演示页不传任何 props 时仍然走 mock。
 * 真实后端走 `AiChatStreamRequest`，事件类型来自 `./stream/types`。
 */
import type { AiStreamDone, AiStreamEvent } from './stream/types';

export type AiChatRole = 'user' | 'assistant';

export type AiChatStatus = 'pending' | 'streaming' | 'done' | 'error' | 'cancelled';

/** 校验/应用阶段的一条问题 */
export interface AiChatIssue {
  level: 'error' | 'warning';
  code: string;
  message: string;
  elementId?: string;
  elementType?: string;
  path?: string;
}

/** 按组件类型汇总的变更数量 */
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

/** 校验器返回值：schema 是归一化后的结构，不是模型原始 JSON */
export interface AiChatValidationResult {
  validation: AiChatValidation;
  schema?: Record<string, unknown>;
}

export interface AiChatApplyPayload {
  /** 归一化后的页面结构 */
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
  /** 唯一标识，用于列表 key */
  id: string | number;
  /** 消息角色，决定气泡左右位置（user → 右侧，assistant → 左侧） */
  role: AiChatRole;
  /** 气泡文本内容 */
  content: string;
  /** 头像地址（可选） */
  avatar?: string;
  /** 是否处于加载（打字）状态 */
  loading?: boolean;

  /** 流式状态；旧 mock 链路不设置 */
  status?: AiChatStatus;
  /** 思考过程（reasoning 增量累积） */
  reasoning?: string;
  reasoningOpen?: boolean;
  reasoningChars?: number;
  /** 错误文案（流失败 / 结果不可用） */
  error?: string;
  errorRetryable?: boolean;
  /** parseOk=false：content 是模型原始输出，需要按原文展示 */
  rawMode?: boolean;

  /** done 事件原文（markRaw 后挂载） */
  done?: AiStreamDone;
  validation?: AiChatValidation;
  /** 归一化后的结构，可直接应用 */
  schema?: Record<string, unknown>;
  rawSchema?: Record<string, unknown>;
  applied?: boolean;
  applyError?: string;
  /** 会话历史回放的消息：不提供「应用」入口 */
  historical?: boolean;
  conversationId?: string;
  assistantMessageId?: string;
}

/**
 * 旧的纯文本回复源。
 * - 返回 `Promise<string>`：一次性返回完整回复
 * - 返回 `ReadableStream<Uint8Array>`：流式（纯文本）逐段返回
 */
export type AiChatRequest = (content: string, signal: AbortSignal) => Promise<string> | ReadableStream<Uint8Array>;

/**
 * 新的流式回复源：由调用方组装真实请求，返回 SSE 事件。
 * 编辑器会在这里注入页面上下文与 Token；组件本身不关心传输细节。
 */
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
  /** 自定义请求函数，不传则使用内置 mock 流式回复 */
  request?: AiChatRequest;
  /** 真实后端流式请求；优先于 request */
  streamRequest?: AiChatStreamRequest;
  /** 结果校验器；不传则结果不可应用 */
  validateResult?: AiChatValidateResult;
  /** 应用回调；不传则不展示「应用」按钮 */
  applyHandler?: AiChatApplyHandler;

  /** 输入框占位符 */
  placeholder?: string;
  /** 用户头像地址 */
  userAvatar?: string;
  /** 助手头像地址 */
  assistantAvatar?: string;
  /** 对话列表最大高度 */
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
