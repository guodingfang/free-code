/**
 * AI 对话组件类型定义
 */

export type AiChatRole = 'user' | 'assistant';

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
}

/**
 * 可配置的 AI 回复源。
 * - 返回 `Promise<string>`：一次性返回完整回复
 * - 返回 `ReadableStream<Uint8Array>`：流式（SSE / 纯文本）逐段返回
 *
 * @param content 用户输入内容
 * @param signal  用于中断请求的 AbortSignal
 */
export type AiChatRequest = (
  content: string,
  signal: AbortSignal,
) => Promise<string> | ReadableStream<Uint8Array>;

export interface AiChatProps {
  /** 自定义请求函数，不传则使用内置 mock 流式回复 */
  request?: AiChatRequest;
  /** 输入框占位符 */
  placeholder?: string;
  /** 用户头像地址 */
  userAvatar?: string;
  /** 助手头像地址 */
  assistantAvatar?: string;
  /** 对话列表最大高度 */
  maxHeight?: string;
}
