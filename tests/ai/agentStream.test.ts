import { describe, expect, it } from 'vitest';
import { AiStreamApiError } from '../../packages/ai/src/agent';
import { resolveAgentStreamUrl, streamAgentRunEvents } from '../../packages/ai/src/agent/stream';

const encoder = new TextEncoder();

/** 用最小的 Response 替身喂 chunk：测试只关心帧解析，不需要真的 TCP */
function sseResponse(chunks: string[]) {
  let cursor = 0;
  return {
    ok: true,
    status: 200,
    headers: new Headers({ 'content-type': 'text/event-stream' }),
    body: {
      getReader: () => ({
        read: async () =>
          cursor < chunks.length
            ? { done: false, value: encoder.encode(chunks[cursor++]) }
            : { done: true, value: undefined },
        cancel: async () => undefined,
        releaseLock: () => undefined,
      }),
    },
  } as unknown as Response;
}

function jsonResponse(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ 'content-type': 'application/json' }),
    json: async () => body,
    body: null,
  } as unknown as Response;
}

function frame(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

async function collectEvents(chunks: string[], options: { signal?: AbortSignal; fetchImpl?: typeof fetch } = {}) {
  const events = [];
  const generator = streamAgentRunEvents(
    { goal: '营收总览' },
    {
      accessToken: 'token',
      fetchImpl: options.fetchImpl ?? ((async () => sseResponse(chunks)) as unknown as typeof fetch),
      ...(options.signal ? { signal: options.signal } : {}),
    },
  );
  for await (const event of generator) events.push(event);
  return events;
}

describe('resolveAgentStreamUrl', () => {
  it('keeps a single /api segment', () => {
    expect(resolveAgentStreamUrl()).toBe('/api/agent/stream');
    expect(resolveAgentStreamUrl('/api/')).toBe('/api/agent/stream');
    expect(resolveAgentStreamUrl('http://192.168.9.147:8080')).toBe('http://192.168.9.147:8080/api/agent/stream');
  });
});

describe('streamAgentRunEvents', () => {
  it('parses started / step / completed in order', async () => {
    const events = await collectEvents([
      frame('run.started', { runId: 'run-1', goal: '营收总览' }),
      frame('step.completed', { index: 1, tool: 'plan_page', status: 'succeeded', latency_ms: 18800 }),
      frame('run.completed', {
        id: 'run-1',
        user_id: '1',
        goal: '营收总览',
        page_id: null,
        status: 'succeeded',
        steps: [],
        result: { elements: [], elementsMap: {} },
        answer: '已生成',
        approval_required: true,
        saved_page_id: null,
        published: false,
        created_at: '2026-11-16T03:00:21.078242+00:00',
        error: null,
      }),
    ]);

    expect(events.map((event) => event.type)).toEqual(['started', 'step', 'completed']);
    const completed = events[2];
    expect(completed.type).toBe('completed');
    if (completed.type === 'completed') {
      expect(completed.data.approvalRequired).toBe(true);
      expect(completed.data.createdAt).toBe('2026-11-16T03:00:21.078242+00:00');
      expect(completed.data.savedPageId).toBeNull();
    }
  });

  it('handles frames split across network chunks', async () => {
    const first = 'event: run.started\ndata: {"runId":"run-2"';
    const second =
      ',"goal":"g"}\n\nevent: step.completed\ndata: {"index":1,"tool":"plan_page","status":"succeeded"}\n\n';
    const events = await collectEvents([first, second, frame('run.failed', { message: 'done' })]);
    expect(events[0]).toEqual({ type: 'started', data: { runId: 'run-2', goal: 'g' } });
    expect(events[1].type).toBe('step');
  });

  it('unwraps the { code, message, data } envelope on every event', async () => {
    const envelope = (data: unknown, code = 0) => ({ code, message: 'ok', data });
    const events = await collectEvents([
      frame('run.started', envelope({ runId: 'run-env', goal: '营收总览' })),
      frame('step.completed', envelope({ index: 1, tool: 'plan_page', status: 'succeeded', latency_ms: 18800 })),
      frame(
        'run.completed',
        envelope({
          id: 'run-env',
          user_id: '1',
          goal: '营收总览',
          page_id: null,
          status: 'succeeded',
          steps: [],
          result: null,
          answer: '完成',
          approval_required: true,
          saved_page_id: null,
          published: false,
          created_at: '2026-11-16T03:00:21.078242+00:00',
          error: null,
        }),
      ),
    ]);

    expect(events[0]).toEqual({ type: 'started', data: { runId: 'run-env', goal: '营收总览' } });
    const step = events[1];
    expect(step.type).toBe('step');
    if (step.type === 'step') expect(step.data.latencyMs).toBe(18800);
    const completed = events[2];
    expect(completed.type).toBe('completed');
    if (completed.type === 'completed') expect(completed.data.approvalRequired).toBe(true);
  });

  it('reads code / message from the run.failed envelope', async () => {
    const events = await collectEvents([
      frame('run.failed', { code: 1200, message: '规划失败', data: { runId: 'run-5' } }),
    ]);
    expect(events).toEqual([{ type: 'failed', data: { runId: 'run-5', code: 1200, message: '规划失败' } }]);
  });

  it("keeps the failed event's full AgentRun and reads the explicit runId", async () => {
    const failedRun = {
      id: 'run-6',
      runId: 'run-6',
      user_id: '1',
      goal: '营收总览',
      page_id: null,
      status: 'failed',
      steps: [{ index: 1, tool: 'plan_page', status: 'failed', latency_ms: 18800 }],
      result: null,
      answer: '',
      approval_required: false,
      saved_page_id: null,
      published: false,
      created_at: '2026-11-16T03:00:21.078242+00:00',
      error: '上游模型失败',
    };
    const events = await collectEvents([frame('run.failed', { code: 1200, message: '', data: failedRun })]);

    const failure = events[0];
    expect(failure.type).toBe('failed');
    if (failure.type !== 'failed') return;
    expect(failure.data.runId).toBe('run-6');
    expect(failure.data.code).toBe(1200);
    expect(failure.data.run?.status).toBe('failed');
    expect(failure.data.run?.steps[0].tool).toBe('plan_page');
  });

  it('双层信封（平台信封里套 Agent 信封）也能取到 run.failed 的 steps', async () => {
    // 后端实测形状：payload.data.data.steps —— 平台信封再套一层 Agent 信封
    const failedRun = {
      id: 'run-9',
      runId: 'run-9',
      user_id: '1',
      goal: '营收总览',
      page_id: null,
      status: 'failed',
      steps: [{ index: 1, tool: 'generate_page', status: 'failed', latency_ms: 60000 }],
      result: null,
      answer: '',
      approval_required: false,
      saved_page_id: null,
      published: false,
      created_at: '2026-11-16T03:00:21.078242+00:00',
      error: '上游模型失败',
    };
    const events = await collectEvents([
      frame('run.failed', {
        code: 0,
        message: '成功',
        data: { code: 1200, message: '上游模型失败', data: failedRun },
      }),
    ]);

    const failure = events[0];
    expect(failure.type).toBe('failed');
    if (failure.type !== 'failed') return;
    // 失败信息落在内层信封上，外层是平台的 code:0
    expect(failure.data.runId).toBe('run-9');
    expect(failure.data.message).toBe('上游模型失败');
    expect(failure.data.run?.status).toBe('failed');
    expect(failure.data.run?.steps).toHaveLength(1);
    expect(failure.data.run?.steps[0].tool).toBe('generate_page');
  });

  it('falls back to the AgentRun id when the event omits runId', async () => {
    const events = await collectEvents([
      frame('run.failed', {
        code: 5000,
        message: '内部错误',
        data: { id: 'run-7', status: 'failed', steps: [] },
      }),
    ]);
    const failure = events[0];
    expect(failure.type).toBe('failed');
    if (failure.type === 'failed') expect(failure.data.runId).toBe('run-7');
  });

  it('reads a runId placed outside the data field', async () => {
    const events = await collectEvents([
      frame('run.failed', { runId: 'run-8', message: '失败', data: { id: 'other' } }),
    ]);
    const failure = events[0];
    expect(failure.type).toBe('failed');
    if (failure.type === 'failed') expect(failure.data.runId).toBe('run-8');
  });

  it('keeps the envelope code even when no message is given', async () => {
    const events = await collectEvents([frame('run.failed', { code: 5000, message: '', data: null })]);
    expect(events[0]).toEqual({ type: 'failed', data: { code: 5000, message: '' } });
  });

  it('raises an error when a non-terminal event carries a non-zero code', async () => {
    await expect(
      collectEvents([frame('run.started', { code: 1200, message: '规划失败', data: null })]),
    ).rejects.toMatchObject({ code: 1200, stage: 'stream', retryable: true });
  });

  it('raises an error when run.completed carries a non-zero code', async () => {
    await expect(
      collectEvents([frame('run.completed', { code: 5000, message: '生成失败', data: null })]),
    ).rejects.toMatchObject({ code: 5000, stage: 'stream' });
  });

  it('treats run.failed as a terminal event instead of an exception', async () => {
    const events = await collectEvents([frame('run.failed', { runId: 'run-3', message: '上游模型失败' })]);
    expect(events).toEqual([{ type: 'failed', data: { runId: 'run-3', message: '上游模型失败' } }]);
  });

  it('ignores unknown events', async () => {
    const events = await collectEvents([
      'event: ping\ndata: {}\n\n',
      frame('step.completed', { index: 1, tool: 'get_page', status: 'succeeded' }),
      frame('run.failed', { message: '失败' }),
    ]);
    expect(events.map((event) => event.type)).toEqual(['step', 'failed']);
  });

  it('raises a retryable error when the stream ends without a terminal event', async () => {
    await expect(collectEvents([frame('run.started', { runId: 'run-4' })])).rejects.toMatchObject({
      code: 5000,
      stage: 'stream',
      retryable: true,
      truncated: true,
    });
  });

  it('surfaces a JSON envelope failure before the stream starts', async () => {
    await expect(
      collectEvents([], {
        fetchImpl: (async () => jsonResponse({ code: 1200, message: '规划失败' })) as unknown as typeof fetch,
      }),
    ).rejects.toMatchObject({ code: 1200, stage: 'preflight', retryable: true });
  });

  it('reports an aborted request without calling the network', async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(collectEvents([], { signal: controller.signal })).rejects.toBeInstanceOf(AiStreamApiError);
    await expect(collectEvents([], { signal: controller.signal })).rejects.toMatchObject({ stage: 'aborted' });
  });
});

describe('streamAgentRunEvents · 新版片段事件', () => {
  it('yields the partial run for run.completed (only id + status)', async () => {
    const events = await collectEvents([
      frame('run.completed', { code: 0, message: 'ok', data: { id: 'run-partial', status: 'succeeded' } }),
    ]);
    const completed = events[0];
    expect(completed.type).toBe('completed');
    if (completed.type === 'completed') {
      expect(completed.data.id).toBe('run-partial');
      expect(completed.data.status).toBe('succeeded');
      // 片段没有 steps / result：调用方必须再用 GET /runs/{id} 补全
      expect(completed.data.steps).toEqual([]);
      expect(completed.data.result).toBeNull();
    }
  });

  it('reads runId and error from a partial run.failed envelope', async () => {
    const events = await collectEvents([
      frame('run.failed', {
        code: 1200,
        message: 'Agent 执行失败原因',
        data: { runId: 'run-x', id: 'run-x', status: 'failed', error: '上游超时' },
      }),
    ]);
    const failure = events[0];
    expect(failure.type).toBe('failed');
    if (failure.type !== 'failed') return;
    expect(failure.data.runId).toBe('run-x');
    expect(failure.data.code).toBe(1200);
    expect(failure.data.message).toBe('Agent 执行失败原因');
    // 片段里带的 Run 只有一个壳，真实 error 文案优先用信封 message
    expect(failure.data.run?.error).toBe('上游超时');
  });
});

describe('streamAgentRunEvents · 2026-11 新增契约', () => {
  it('忽略 ping 心跳，不当业务事件下发', async () => {
    const events = await collectEvents([
      frame('run.started', { runId: 'run-1', goal: '营收总览' }),
      frame('ping', { code: 0, message: 'ok', data: {} }),
      frame('ping', { code: 0, message: 'ok', data: {} }),
      frame('run.completed', { id: 'run-1', status: 'succeeded', steps: [], result: null }),
    ]);
    expect(events.map((event) => event.type)).toEqual(['started', 'completed']);
  });

  it('run.started 透传 conversationId（未传会话时为 null）', async () => {
    const events = await collectEvents([
      frame('run.started', { runId: 'run-1', goal: 'x', conversationId: 'c-9' }),
      frame('run.completed', { id: 'run-1', status: 'succeeded', steps: [], result: null }),
    ]);
    const started = events[0];
    expect(started.type).toBe('started');
    if (started.type !== 'started') return;
    expect(started.data.conversationId).toBe('c-9');
  });

  it('run.completed 直接带上完整 Run（steps + result），无需再查详情', async () => {
    const events = await collectEvents([
      frame('run.completed', {
        id: 'run-full',
        status: 'succeeded',
        steps: [{ index: 1, tool: 'generate_page', status: 'succeeded', latency_ms: 70000 }],
        result: { agent: { kind: 'page_draft', summary: { topLevelElementCount: 3 }, artifacts: {} } },
      }),
    ]);
    const completed = events[0];
    expect(completed.type).toBe('completed');
    if (completed.type !== 'completed') return;
    expect(completed.data.steps).toHaveLength(1);
    expect(completed.data.result?.kind).toBe('page_draft');
    expect(completed.data.result?.summary.topLevelElementCount).toBe(3);
  });
});

describe('并发超限 429', () => {
  it('流前的 JSON 429 保留 status，供 UI 识别成「并发超限」而不是「生成失败」', async () => {
    const fetchImpl = (async () => ({
      ok: false,
      status: 429,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ code: 1200, message: '同时进行的 Agent 任务已达上限（3 个）' }),
      body: null,
    })) as unknown as typeof fetch;

    const failure = await (async () => {
      try {
        for await (const _event of streamAgentRunEvents({ goal: '营收总览' }, { accessToken: 'token', fetchImpl })) {
          // 不该收到任何事件：后端在进入循环前就拒绝了
        }
        return null;
      } catch (error) {
        return error as AiStreamApiError;
      }
    })();

    expect(failure).toBeInstanceOf(AiStreamApiError);
    expect(failure?.status).toBe(429);
    expect(failure?.stage).toBe('preflight');
    expect(failure?.message).toContain('上限');
  });
});

describe('流前校验失败（HTTP 422）', () => {
  it('从 data 明细里提取可读原因，而不是只说「HTTP 422」', async () => {
    const fetchImpl = (async () => ({
      ok: false,
      status: 422,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        code: 1001,
        data: [{ type: 'too_long', loc: ['body', 'imageIds'], msg: '最多 4 张参考图' }],
      }),
      body: null,
    })) as unknown as typeof fetch;

    const failure = await (async () => {
      try {
        for await (const _event of streamAgentRunEvents(
          { goal: '按图生成', imageIds: ['a', 'b', 'c', 'd', 'e'] },
          { accessToken: 'token', fetchImpl },
        )) {
          // 不该收到事件
        }
        return null;
      } catch (error) {
        return error as AiStreamApiError;
      }
    })();

    expect(failure?.code).toBe(1001);
    expect(failure?.status).toBe(422);
    expect(failure?.message).toContain('body.imageIds');
    expect(failure?.message).toContain('最多 4 张参考图');
    expect(failure?.message).not.toBe('Agent 请求失败（HTTP 422）');
  });

  it('422 但没带明细时给参数校验的通用文案', async () => {
    const fetchImpl = (async () => ({
      ok: false,
      status: 422,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ code: 1001 }),
      body: null,
    })) as unknown as typeof fetch;

    const failure = await (async () => {
      try {
        for await (const _event of streamAgentRunEvents({ goal: 'g' }, { accessToken: 'token', fetchImpl })) {
          // 不该收到事件
        }
        return null;
      } catch (error) {
        return error as AiStreamApiError;
      }
    })();

    expect(failure?.message).toContain('参数不合法');
  });
});
