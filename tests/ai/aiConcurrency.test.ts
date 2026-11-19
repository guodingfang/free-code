import { beforeEach, describe, expect, it } from 'vitest';
import {
  AI_MAX_CONCURRENT,
  AiConcurrencyError,
  acquireAiSlot,
  aiActiveCount,
  aiAvailableSlots,
  resetAiConcurrency,
  tryAcquireAiSlot,
} from '../../packages/ai/src/concurrency';
import { streamAgentRunEvents } from '../../packages/ai/src/agent/stream';
import { AiStreamApiError } from '../../packages/ai/src/stream/errors';

beforeEach(() => {
  resetAiConcurrency();
});

describe('AI 并发闸门', () => {
  it('最多放行 3 个，第 4 个拿到 null', () => {
    const releases = Array.from({ length: AI_MAX_CONCURRENT }, () => tryAcquireAiSlot());
    expect(releases.every(Boolean)).toBe(true);
    expect(aiActiveCount()).toBe(AI_MAX_CONCURRENT);
    expect(aiAvailableSlots()).toBe(0);
    expect(tryAcquireAiSlot()).toBeNull();
  });

  it('释放后立刻能再申请，重复释放不会把计数减成负数', () => {
    const release = acquireAiSlot() as () => void;
    expect(aiActiveCount()).toBe(1);
    release();
    release();
    expect(aiActiveCount()).toBe(0);

    const again = tryAcquireAiSlot();
    expect(again).not.toBeNull();
    again!();
    expect(aiActiveCount()).toBe(0);
  });

  it('acquireAiSlot 满了直接抛 AiConcurrencyError（带上限与提示文案）', () => {
    const releases = Array.from({ length: AI_MAX_CONCURRENT }, () => acquireAiSlot());
    expect(() => acquireAiSlot()).toThrow(AiConcurrencyError);
    try {
      acquireAiSlot();
    } catch (error) {
      const concurrency = error as AiConcurrencyError;
      expect(concurrency.code).toBe(429);
      expect(concurrency.limit).toBe(AI_MAX_CONCURRENT);
      expect(concurrency.message).toContain(`上限（${AI_MAX_CONCURRENT} 个）`);
    }
    releases.forEach((release) => release());
    expect(aiActiveCount()).toBe(0);
  });
});

const encoder = new TextEncoder();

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

function frame(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

const completedFrames = [
  frame('run.started', { runId: 'run-1', goal: '营收总览' }),
  frame('run.completed', { id: 'run-1', status: 'succeeded', steps: [], result: null }),
];

async function drain(fetchImpl: typeof fetch, frames = completedFrames) {
  const events = [];
  for await (const event of streamAgentRunEvents({ goal: '营收总览' }, { accessToken: 'token', fetchImpl })) {
    events.push(event);
  }
  return events;
}

describe('流式入口的并发占用', () => {
  it('额度用满时不发请求，直接抛 429', async () => {
    let fetched = 0;
    const fetchImpl = (async () => {
      fetched += 1;
      return sseResponse(completedFrames);
    }) as unknown as typeof fetch;

    const releases = Array.from({ length: AI_MAX_CONCURRENT }, () => acquireAiSlot());
    await expect(drain(fetchImpl)).rejects.toThrow(AiStreamApiError);
    expect(fetched).toBe(0);
    expect(aiActiveCount()).toBe(AI_MAX_CONCURRENT);

    releases.forEach((release) => release());
  });

  it('跑完一整轮后自动归还额度', async () => {
    const fetchImpl = (async () => sseResponse(completedFrames)) as unknown as typeof fetch;
    const events = await drain(fetchImpl);
    expect(events.map((event) => event.type)).toEqual(['started', 'completed']);
    expect(aiActiveCount()).toBe(0);
  });

  it('流抛错时同样归还额度（不会越用越少）', async () => {
    const fetchImpl = (async () => {
      throw new Error('network down');
    }) as unknown as typeof fetch;
    await expect(drain(fetchImpl)).rejects.toThrow(AiStreamApiError);
    expect(aiActiveCount()).toBe(0);
  });

  it('连做 4 轮都不会因为额度泄漏被挡住', async () => {
    const fetchImpl = (async () => sseResponse(completedFrames)) as unknown as typeof fetch;
    for (let round = 0; round < 4; round += 1) {
      await drain(fetchImpl);
    }
    expect(aiActiveCount()).toBe(0);
  });
});
