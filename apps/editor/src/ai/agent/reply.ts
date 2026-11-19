/**
 * 一轮结束时助手气泡里要说的话（只覆盖成功 / 取消）。
 *
 * 失败不追加气泡：错误由结果区的告警块呈现（带图标、原文与重试），
 * 气泡里再说一遍同一句话只会让人以为是两条不同的错误。
 */

export type AgentReplyPhase = 'idle' | 'running' | 'succeeded' | 'failed' | 'cancelled';

export interface AgentReplyInput {
  phase: AgentReplyPhase;
  /** 后端给的自然语言答复（成功时才有意义） */
  answer?: string | null;
}

const SUCCEEDED_FALLBACK = '已完成，可在下方把结果应用到画布，或继续追问调整。';
const FAILED_FALLBACK = '这一轮执行失败，可以调整描述后重试。';
const CANCELLED_TEXT = '已取消这一轮。';

function clean(value?: string | null): string {
  return typeof value === 'string' ? value.trim() : '';
}

export function agentAssistantReply(input: AgentReplyInput): string {
  if (input.phase === 'cancelled') return CANCELLED_TEXT;
  if (input.phase === 'succeeded') return clean(input.answer) || SUCCEEDED_FALLBACK;
  return '';
}

/**
 * 失败态展示用的错误文案（唯一出处）：流事件 message → Run.error → 通用兜底。
 * `Run.error` 必须参与，否则打开历史失败 Run 或对账拿到 failed 时是一片空白。
 */
export function agentFailureText(errorMessage?: string | null, runError?: string | null): string {
  return clean(errorMessage) || clean(runError) || FAILED_FALLBACK;
}

/**
 * 后端会把失败原因也写成一条 assistant 消息（如「执行失败：运行中断，请重新发起」）。
 * 重新打开历史会话时，那条消息与告警块说的是同一件事，必须只留一处。
 */
export function looksLikeFailureMessage(content?: string | null): boolean {
  const text = clean(content);
  return /^(执行失败|运行失败|运行中断|生成失败|任务失败|这一轮没有完成)/.test(text);
}

export interface AgentRunningHintInput {
  /** 本地 SSE 是否在跑 */
  streaming: boolean;
  /** 是否在轮询历史 Run */
  polling: boolean;
  /** 轮询被动停止的原因 */
  pollStoppedReason: '' | 'timeout' | 'expired';
}

/**
 * 「Run 状态是 running」时的说明文案。三种情况必须区分：
 * 本地流在跑、轮询后台、轮询已停（否则统统显示成「Agent 正在执行」，用户以为卡死）。
 */
export function agentRunningHint(input: AgentRunningHintInput): string {
  if (input.streaming) return 'Agent 正在执行…';
  if (input.polling) return '后台仍在运行，正在同步进度…';
  if (input.pollStoppedReason === 'timeout') return '已停止自动同步；后台可能仍在运行，可手动刷新';
  if (input.pollStoppedReason === 'expired') return '运行记录已过期，无法继续同步';
  return '后台仍在运行';
}
