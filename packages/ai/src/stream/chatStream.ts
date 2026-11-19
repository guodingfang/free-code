import { AiConcurrencyError, tryAcquireAiSlot } from '../concurrency';
import { AiStreamApiError, type AiStreamApiErrorOptions } from './errors';
import { SseBlockParser, type SseBlock } from './sseParser';
import type { AiStreamBody, AiStreamDone, AiStreamErrorPayload, AiStreamEvent, AiStreamMeta } from './types';

export { AiStreamApiError } from './errors';
export type { AiStreamErrorStage, AiStreamApiErrorOptions } from './errors';
export type * from './types';

/**
 * apiBaseURL 默认已是 `/api`；这里保证 `/api` 只出现一次，同时兼容传 origin 的场景。
 * Agent 的 SSE 客户端共用同一套收敛规则，故对外导出。
 */
export function resolveAiApiBase(apiBaseURL = '/api'): string {
  const raw = String(apiBaseURL || '')
    .trim()
    .replace(/\/+$/, '');
  return !raw ? '/api' : /\/api$/.test(raw) ? raw : `${raw}/api`;
}

export function resolveAiStreamUrl(apiBaseURL = '/api'): string {
  return `${resolveAiApiBase(apiBaseURL)}/ai/chat/stream`;
}

/** P1：先规划后生成的流式接口 */
export function resolveAiPageGenerateUrl(apiBaseURL = '/api'): string {
  return `${resolveAiApiBase(apiBaseURL)}/ai/page/generate`;
}

export interface AiStreamOptions {
  /** 由调用方注入（编辑器从 localStorage 读取），包本身不依赖 Pinia / utils */
  accessToken: string;
  /** 默认 '/api'；允许传 origin 或已含 /api 的地址 */
  apiBaseURL?: string;
  /** 完全自定义地址，优先于 apiBaseURL */
  streamUrl?: string;
  signal?: AbortSignal;
  /** 空闲超时：超过这么久没有任何事件（含 ping）就主动中断，默认 60s */
  idleTimeoutMs?: number;
  fetchImpl?: typeof fetch;
  headers?: Record<string, string>;
}

/**
 * SSE 异步生成器：开始前 / 中途 / 用户停止三类失败统一抛 AiStreamApiError（aborted 不是错误）。
 */
export async function* streamAiChatEvents(
  request: AiStreamBody,
  options: AiStreamOptions,
): AsyncGenerator<AiStreamEvent, void, void> {
  const token = options.accessToken?.trim();
  if (!token) {
    throw new AiStreamApiError('未登录或登录已过期', {
      code: 1002,
      stage: 'configuration',
    });
  }
  if (options.signal?.aborted) {
    throw new AiStreamApiError('已停止生成', { code: 0, stage: 'aborted' });
  }

  const url = options.streamUrl || resolveAiStreamUrl(options.apiBaseURL);
  const internal = new AbortController();
  let abortedByCaller = false;
  let timedOut = false;
  let partial = false;
  let meta: AiStreamMeta | undefined;
  let idleTimer: ReturnType<typeof setTimeout> | undefined;

  const onCallerAbort = () => {
    abortedByCaller = true;
    internal.abort();
  };
  options.signal?.addEventListener('abort', onCallerAbort, { once: true });

  const armIdle = () => {
    if (idleTimer) clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      timedOut = true;
      internal.abort();
    }, options.idleTimeoutMs ?? 60_000);
  };

  const fail = (message: string, extra: AiStreamApiErrorOptions = {}) =>
    new AiStreamApiError(message, {
      partial,
      conversationId: meta?.conversationId,
      assistantMessageId: meta?.assistantMessageId,
      ...extra,
    });

  /**
   * 并发闸门：所有调用方（内联助手 / 诊断 / Agent）共用同一份额度。
   * 必须放在 token / aborted 的早退之后、try 之前——早退在 try 外，先占用会漏释放。
   */
  const releaseSlot = tryAcquireAiSlot();
  if (!releaseSlot) {
    throw new AiStreamApiError(new AiConcurrencyError().message, { code: 429, stage: 'preflight' });
  }

  try {
    armIdle();
    // 不要设置 Accept: text/event-stream —— 流开始前的错误需要按 JSON 返回
    const response = await (options.fetchImpl ?? fetch)(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(request),
      signal: internal.signal,
    });

    const contentType = response.headers.get('content-type') ?? '';

    // 流开始前失败：普通 R 信封
    if (!contentType.includes('text/event-stream')) {
      const envelope = (await response.json().catch(() => null)) as {
        code?: number;
        message?: string;
      } | null;
      if (!response.ok) {
        throw fail(envelope?.message || `AI 请求失败（HTTP ${response.status}）`, {
          code: envelope?.code ?? response.status,
          stage: 'preflight',
          status: response.status,
          retryable: response.status >= 500 || response.status === 429,
        });
      }
      if (envelope && typeof envelope.code === 'number' && envelope.code !== 0) {
        throw fail(envelope.message || 'AI 请求失败', {
          code: envelope.code,
          stage: 'preflight',
          status: response.status,
          retryable: envelope.code === 1200 || envelope.code === 5000,
        });
      }
      throw fail('AI 服务未返回事件流', {
        code: 5000,
        stage: 'preflight',
        status: response.status,
      });
    }

    if (!response.ok) {
      throw fail(`AI 请求失败（HTTP ${response.status}）`, {
        code: response.status,
        stage: 'preflight',
        status: response.status,
        retryable: response.status >= 500 || response.status === 429,
      });
    }
    if (!response.body) {
      throw fail('当前浏览器不支持流式响应', { code: 5000, stage: 'preflight' });
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    const parser = new SseBlockParser();
    let terminal = false;
    let sawDoneMarker = false;

    const handleBlock = (block: SseBlock): AiStreamEvent | null => {
      // OpenAI 风格的结束标记：只在没有收到 done 时作为兜底
      if (block.event === 'message' && block.data.trim() === '[DONE]') {
        sawDoneMarker = true;
        return null;
      }

      let payload: unknown;
      try {
        payload = JSON.parse(block.data);
      } catch {
        throw fail('AI 事件解析失败', { code: 5000, stage: 'parse', retryable: true });
      }

      switch (block.event) {
        case 'meta': {
          const next = payload as AiStreamMeta;
          if (!next?.conversationId) {
            throw fail('AI 事件缺少 conversationId', { code: 5000, stage: 'parse' });
          }
          meta = next;
          return { type: 'meta', data: next };
        }
        case 'reasoning':
          partial = true;
          return { type: 'reasoning', data: payload as { content: string } };
        case 'delta':
          partial = true;
          return { type: 'delta', data: payload as { content: string } };
        case 'ping':
          return { type: 'ping', data: {} };
        case 'done': {
          const done = payload as AiStreamDone;
          if (!done?.result) {
            throw fail('AI 完成事件缺少 result', { code: 5000, stage: 'parse' });
          }
          terminal = true;
          return { type: 'done', data: done };
        }
        case 'error': {
          const error = payload as AiStreamErrorPayload;
          partial = error.partial || partial;
          throw fail(error.message || 'AI 服务异常', {
            code: error.code ?? 5000,
            stage: 'stream',
            retryable: error.retryable,
            conversationId: error.conversationId ?? meta?.conversationId,
            assistantMessageId: error.assistantMessageId ?? meta?.assistantMessageId,
          });
        }
        // 未知事件忽略，保持向后兼容
        default:
          return null;
      }
    };

    try {
      while (!terminal && !sawDoneMarker) {
        const { value, done } = await reader.read();
        if (done) break;
        armIdle();
        for (const block of parser.push(decoder.decode(value, { stream: true }))) {
          const event = handleBlock(block);
          if (event) yield event;
          if (terminal || sawDoneMarker) break;
        }
      }

      if (!terminal && !sawDoneMarker) {
        for (const block of parser.push(decoder.decode())) {
          const event = handleBlock(block);
          if (event) yield event;
          if (terminal || sawDoneMarker) break;
        }
      }
      if (!terminal && !sawDoneMarker) {
        // 最后一帧可能没有结尾空行
        for (const block of parser.flush()) {
          const event = handleBlock(block);
          if (event) yield event;
          if (terminal || sawDoneMarker) break;
        }
      }

      if (!terminal) {
        throw fail(sawDoneMarker ? 'AI 仅返回结束标记，未返回页面结果' : 'AI 流意外中断，请重试', {
          code: 5000,
          stage: 'stream',
          retryable: true,
          truncated: true,
        });
      }
    } finally {
      try {
        await reader.cancel();
      } catch {
        // 流已关闭，忽略
      }
      try {
        reader.releaseLock();
      } catch {
        // 同上
      }
    }
  } catch (error) {
    if (error instanceof AiStreamApiError) throw error;
    if (abortedByCaller) {
      throw fail('已停止生成', { code: 0, stage: 'aborted', cause: error });
    }
    if (timedOut) {
      throw fail('AI 响应超时，请稍后重试', {
        code: 5000,
        stage: 'timeout',
        retryable: true,
        truncated: true,
        cause: error,
      });
    }
    throw fail('AI 连接中断，请重试', {
      code: 5000,
      stage: 'stream',
      retryable: true,
      truncated: true,
      cause: error,
    });
  } finally {
    if (idleTimer) clearTimeout(idleTimer);
    options.signal?.removeEventListener('abort', onCallerAbort);
    releaseSlot();
  }
}

export interface AiStreamHandlers {
  onMeta?: (meta: AiStreamMeta) => void;
  onReasoning?: (text: string) => void;
  onDelta?: (text: string) => void;
  onPing?: () => void;
  onDone?: (done: AiStreamDone) => void;
  onError?: (error: AiStreamApiError) => void;
  onAborted?: () => void;
}

/** 回调风格的薄包装，方便不想写 for await 的调用方 */
export async function streamAiChat(
  request: AiStreamBody,
  handlers: AiStreamHandlers,
  options: AiStreamOptions,
): Promise<void> {
  try {
    for await (const event of streamAiChatEvents(request, options)) {
      switch (event.type) {
        case 'meta':
          handlers.onMeta?.(event.data);
          break;
        case 'reasoning':
          handlers.onReasoning?.(event.data.content);
          break;
        case 'delta':
          handlers.onDelta?.(event.data.content);
          break;
        case 'ping':
          handlers.onPing?.();
          break;
        case 'done':
          handlers.onDone?.(event.data);
          break;
      }
    }
  } catch (error) {
    const apiError =
      error instanceof AiStreamApiError
        ? error
        : new AiStreamApiError('AI 请求失败', { stage: 'stream', retryable: true, cause: error });
    if (apiError.stage === 'aborted') {
      handlers.onAborted?.();
      return;
    }
    if (handlers.onError) {
      handlers.onError(apiError);
      return;
    }
    throw apiError;
  }
}
