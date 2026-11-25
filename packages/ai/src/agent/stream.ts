/**
 * Agent 的 SSE 客户端：`POST /api/agent/stream`。
 *
 * 必须用 fetch + ReadableStream —— 接口是 POST 且要带 Authorization 头，EventSource 两样都不支持。
 * 帧解析复用聊天流的 `SseBlockParser`，事件语义不同故单独一套（run.started / step.completed / ...）。
 */

import { AiConcurrencyError, tryAcquireAiSlot } from '../concurrency';
import { resolveAiApiBase } from '../stream/chatStream';
import { AiStreamApiError, type AiStreamApiErrorOptions } from '../stream/errors';
import { SseBlockParser, type SseBlock } from '../stream/sseParser';
import { toAgentRun, toAgentStep } from './normalize';
import type { AgentRunWire, AgentStepWire } from './normalize';
import type { AgentRunFailure, AgentStreamEvent, AgentStartPayload } from './types';

export function resolveAgentStreamUrl(apiBaseURL = '/api'): string {
  return `${resolveAiApiBase(apiBaseURL)}/agent/stream`;
}

export interface AgentStreamOptions {
  /** 由调用方注入（编辑器从 localStorage 读取），包本身不依赖 Pinia / utils */
  accessToken: string;
  /** 默认 '/api'；允许传 origin 或已含 /api 的地址 */
  apiBaseURL?: string;
  /** 完全自定义地址，优先于 apiBaseURL */
  streamUrl?: string;
  signal?: AbortSignal;
  /**
   * **只设空闲超时，不设总超时**。后端每 15s 发一帧 `ping`，任何一帧都会重置计时；
   * 阈值按「没有 ping 也能撑过最慢 step」设，默认 240s。
   *
   * 不要加「整轮 240s」的总超时：实测整页生成 205–261s，网关侧已把
   * `/api/agent/**` 超时放宽到 600s；客户端设 240s 总超时会把成功的长任务掐断，
   * 表现成「连接中断」，但服务端其实成功了。
   */
  idleTimeoutMs?: number;
  fetchImpl?: typeof fetch;
  headers?: Record<string, string>;
}

/** SSE 的 `data:` 行是平台统一信封：`{ code, message, data }` */
interface AgentSseEnvelope {
  code: number;
  message: string;
  data: unknown;
  /** 原始事件体：个别事件（run.failed）的 runId 可能落在信封外层 */
  raw: Record<string, unknown>;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function toId(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '';
}

/**
 * 解信封：`code === 0` 才算成功，业务字段在 `data` 里。
 * 早期版本直接下发业务字段，这里按「有没有 code」兼容两种形状，避免灰度期互相打断。
 */
function unwrapEnvelope(payload: unknown): AgentSseEnvelope {
  const raw = asRecord(payload);
  const rawCode = raw.code;
  const hasCode = typeof rawCode === 'number' || (typeof rawCode === 'string' && rawCode.trim() !== '');
  if (!hasCode) return { code: 0, message: '', data: payload, raw };
  const parsed = Number(rawCode);
  return {
    code: Number.isFinite(parsed) ? parsed : 0,
    message: typeof raw.message === 'string' ? raw.message : '',
    data: raw.data ?? null,
    raw,
  };
}

/**
 * 取承载 Run 的那一层。
 * `run.completed` / `run.failed` 的业务体是 `{ code, message, data: run }`，但流上还可能再套一层
 * 平台信封（实测会看到 `payload.data.data.steps`）。两种情况都要能取到 Run，
 * 否则失败态会退化成「有错误信息、没有步骤」。
 */
function resolveRunPayload(data: unknown): unknown {
  let current = data;
  for (let depth = 0; depth < 3; depth += 1) {
    const record = asRecord(current);
    const hasOwnData = 'data' in record && record.data != null;
    const looksEnveloped = hasOwnData && (typeof record.code === 'number' || typeof record.code === 'string');
    if (!looksEnveloped) break;
    current = record.data;
  }
  const record = asRecord(current);
  // 少数形状把 Run 挂在 run / result 下
  if (record.run && typeof record.run === 'object') return record.run;
  return current;
}

/**
 * 流开始前失败的兜底文案。
 * Agent 路由的参数校验失败是 **HTTP 422**，明细在 `data: [{ type, loc, msg }]`、
 * 没有 `message`；直接展示「HTTP 422」用户完全不知道哪一项超限（典型是 imageIds 超过 4 张）。
 */
function preflightMessage(data: unknown, status: number): string {
  const items = Array.isArray(data) ? data : [];
  const detail = items
    .map((item) => {
      const record = asRecord(item);
      const location = Array.isArray(record.loc) ? record.loc.join('.') : '';
      const text = typeof record.msg === 'string' ? record.msg : '';
      return [location, text].filter(Boolean).join('：');
    })
    .filter(Boolean);
  if (detail.length) return `请求参数不合法（${detail.join('；')}）`;
  if (status === 422) return '请求参数不合法，请检查输入后重试';
  return `Agent 请求失败（HTTP ${status}）`;
}

/**
 * `run.failed`：信封给 code/message，`data` 是完整 AgentRun（可继续展示目标与步骤）。
 * 后端在失败事件里显式带 runId；`data` 不在 `data` 里时也接受信封外层，最后才回落 Run 自身 id。
 * message 原样保留（可能为空），由展示层结合 code 决定最终文案。
 */
function toRunFailure(envelope: AgentSseEnvelope): AgentRunFailure {
  const payload = resolveRunPayload(envelope.data);
  const inner = asRecord(payload);
  /** 双层信封时真正的 code/message 在内层，外层是平台的 code:0 —— 先读内层，再回退外层 */
  const nested = asRecord(envelope.data);
  const run = toAgentRun(payload as AgentRunWire);
  const runId =
    toId(inner.runId) || toId(inner.run_id) || toId(envelope.raw.runId) || toId(envelope.raw.run_id) || run?.id || '';
  const nestedCode = typeof nested.code === 'number' ? nested.code : 0;
  const code = nestedCode || envelope.code;
  /** 内层信封带非零 code 时，失败原因在内层；否则外层信封的 message 才是这次失败的原因 */
  const candidates = nestedCode
    ? [nested.message, nested.error, envelope.message, inner.error]
    : [envelope.message, nested.message, nested.error, inner.error, inner.reason];
  const message = candidates.find((value): value is string => typeof value === 'string' && value.trim().length > 0);
  return {
    ...(runId ? { runId } : {}),
    ...(code ? { code } : {}),
    message: message?.trim() || '',
    ...(run ? { run } : {}),
  };
}

/**
 * SSE 异步生成器：事件流以 `run.completed` 或 `run.failed` 结束。
 * `run.failed` 是正常终止事件（不抛错），传输 / 协议 / 流前失败才抛 AiStreamApiError。
 */
export async function* streamAgentRunEvents(
  payload: AgentStartPayload,
  options: AgentStreamOptions,
): AsyncGenerator<AgentStreamEvent, void, void> {
  const token = options.accessToken?.trim();
  if (!token) {
    throw new AiStreamApiError('未登录或登录已过期', { code: 1002, stage: 'configuration' });
  }
  if (options.signal?.aborted) {
    throw new AiStreamApiError('已取消', { code: 0, stage: 'aborted' });
  }

  const url = options.streamUrl || resolveAgentStreamUrl(options.apiBaseURL);
  const internal = new AbortController();
  let abortedByCaller = false;
  let timedOut = false;
  let partial = false;
  let stepCount = 0;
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
    }, options.idleTimeoutMs ?? 240_000);
  };

  const fail = (message: string, extra: AiStreamApiErrorOptions = {}) =>
    new AiStreamApiError(message, { partial, ...extra });

  // 并发闸门：与内联助手共用同一份额度，超出上限直接拒绝（不发请求、不产生 Run）
  const releaseSlot = tryAcquireAiSlot();
  if (!releaseSlot) {
    throw new AiStreamApiError(new AiConcurrencyError().message, { code: 429, stage: 'preflight' });
  }

  try {
    armIdle();
    // 不要设置 Accept: text/event-stream —— 流开始前的错误需要按 JSON 信封返回
    const response = await (options.fetchImpl ?? fetch)(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
      signal: internal.signal,
    });

    const contentType = response.headers.get('content-type') ?? '';

    if (!contentType.includes('text/event-stream')) {
      const envelope = (await response.json().catch(() => null)) as {
        code?: number;
        message?: string;
        data?: unknown;
      } | null;
      if (!response.ok) {
        throw fail(envelope?.message || preflightMessage(envelope?.data, response.status), {
          code: envelope?.code ?? response.status,
          stage: 'preflight',
          status: response.status,
          retryable: response.status >= 500 || response.status === 429,
        });
      }
      if (envelope && typeof envelope.code === 'number' && envelope.code !== 0) {
        throw fail(envelope.message || 'Agent 请求失败', {
          code: envelope.code,
          stage: 'preflight',
          status: response.status,
          retryable: envelope.code === 1200 || envelope.code === 5000,
        });
      }
      throw fail('Agent 服务未返回事件流', { code: 5000, stage: 'preflight', status: response.status });
    }

    if (!response.ok) {
      throw fail(`Agent 请求失败（HTTP ${response.status}）`, {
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

    const handleBlock = (block: SseBlock): AgentStreamEvent | null => {
      let eventPayload: unknown;
      try {
        eventPayload = JSON.parse(block.data);
      } catch {
        throw fail('Agent 事件解析失败', { code: 5000, stage: 'parse', retryable: true });
      }

      const envelope = unwrapEnvelope(eventPayload);
      // run.failed 本身就是失败通知（code 非 0 是它的正常形状），其余事件带非 0 code 一律按错误抛出
      if (envelope.code !== 0 && block.event !== 'run.failed') {
        throw fail(envelope.message || 'Agent 运行失败', {
          code: envelope.code,
          stage: 'stream',
          retryable: envelope.code === 1200 || envelope.code === 5000,
        });
      }

      switch (block.event) {
        case 'run.started': {
          const inner = asRecord(envelope.data);
          const runIdRaw = inner.runId ?? inner.run_id;
          const runId = typeof runIdRaw === 'string' ? runIdRaw : '';
          if (!runId) {
            throw fail('Agent 启动事件缺少 runId', { code: 5000, stage: 'parse' });
          }
          partial = true;
          return {
            type: 'started',
            data: {
              runId,
              goal: typeof inner.goal === 'string' ? inner.goal : '',
              // 未传会话时后端回 null，这里按「没有」处理，不塞一个 null 占位
              ...(typeof inner.conversationId === 'string' ? { conversationId: inner.conversationId } : {}),
            },
          };
        }
        // 15s 一帧的保活：上面每个 reader.read() 都会重置空闲计时器，这里只负责不把它当业务事件渲染
        case 'ping':
          return null;
        case 'step.completed': {
          partial = true;
          stepCount += 1;
          return { type: 'step', data: toAgentStep(envelope.data as AgentStepWire, stepCount) };
        }
        case 'run.completed': {
          const run = toAgentRun(resolveRunPayload(envelope.data) as AgentRunWire);
          if (!run) {
            throw fail('Agent 完成事件缺少有效的 Run', { code: 5000, stage: 'parse' });
          }
          terminal = true;
          return { type: 'completed', data: run };
        }
        case 'run.failed': {
          terminal = true;
          return { type: 'failed', data: toRunFailure(envelope) };
        }
        // 未知事件忽略，保持向后兼容
        default:
          return null;
      }
    };

    try {
      while (!terminal) {
        const { value, done } = await reader.read();
        if (done) break;
        armIdle();
        for (const block of parser.push(decoder.decode(value, { stream: true }))) {
          const event = handleBlock(block);
          if (event) yield event;
          if (terminal) break;
        }
      }

      if (!terminal) {
        for (const block of parser.push(decoder.decode())) {
          const event = handleBlock(block);
          if (event) yield event;
          if (terminal) break;
        }
      }
      if (!terminal) {
        // 最后一帧可能没有结尾空行
        for (const block of parser.flush()) {
          const event = handleBlock(block);
          if (event) yield event;
          if (terminal) break;
        }
      }

      if (!terminal) {
        throw fail('Agent 运行中断，请从历史记录恢复结果', {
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
      throw fail('已取消', { code: 0, stage: 'aborted', cause: error });
    }
    if (timedOut) {
      throw fail('Agent 长时间没有响应，请稍后到历史记录查看结果', {
        code: 5000,
        stage: 'timeout',
        retryable: true,
        truncated: true,
        cause: error,
      });
    }
    throw fail('Agent 连接中断，请重试', {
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
