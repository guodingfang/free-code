/**
 * 流式请求的统一错误类型：把「流前的 JSON 错误 / SSE error 事件 / 解析失败 /
 * 超时 / 主动停止」收敛成同一种异常，调用方只需看 stage 与 retryable。
 */

export type AiStreamErrorStage =
  /** 本地配置缺失（如没有 token），请求没有发出 */
  | 'configuration'
  /** 流开始前的失败：HTTP 非 2xx，或 Content-Type 是 JSON 的信封 */
  | 'preflight'
  /** SSE error 事件，或流中途断开 */
  | 'stream'
  /** 事件帧解析失败 */
  | 'parse'
  /** 空闲超时（含 ping 在内长时间没有事件） */
  | 'timeout'
  /** 用户主动停止，不是错误 */
  | 'aborted';

export interface AiStreamApiErrorOptions {
  code?: number;
  stage?: AiStreamErrorStage;
  status?: number;
  retryable?: boolean;
  partial?: boolean;
  truncated?: boolean;
  conversationId?: string;
  assistantMessageId?: string;
  cause?: unknown;
}

export class AiStreamApiError extends Error {
  readonly code: number;
  readonly stage: AiStreamErrorStage;
  readonly status?: number;
  readonly retryable: boolean;
  readonly partial: boolean;
  readonly truncated: boolean;
  readonly conversationId?: string;
  readonly assistantMessageId?: string;
  readonly cause?: unknown;

  constructor(message: string, options: AiStreamApiErrorOptions = {}) {
    super(message);
    this.name = 'AiStreamApiError';
    this.code = options.code ?? 5000;
    this.stage = options.stage ?? 'stream';
    this.status = options.status;
    this.retryable = options.retryable ?? false;
    this.partial = options.partial ?? false;
    this.truncated = options.truncated ?? false;
    this.conversationId = options.conversationId;
    this.assistantMessageId = options.assistantMessageId;
    this.cause = options.cause;
  }
}
