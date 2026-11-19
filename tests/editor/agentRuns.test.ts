import { nextTick } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetAiConcurrency } from '../../packages/ai/src/concurrency';
import { useAgentRuns } from '../../apps/editor/src/ai/agent/useAgentRuns';

/**
 * 管理器只负责「按会话持有实例」，不碰网络：这里只验证注册表语义。
 * 真的跑一轮由 `@/ai/agent/useAgentRun` 的 SSE 负责，另有用例覆盖。
 */
describe('useAgentRuns · 多会话并发', () => {
  beforeEach(() => {
    resetAiConcurrency();
    // onBeforeUnmount 在组件外调用只会告警，测试里静音
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('每个会话一个独立实例，互不影响', () => {
    const runs = useAgentRuns();
    const first = runs.ensure('c1');
    const second = runs.ensure('c2');

    expect(first).not.toBe(second);
    first.phase.value = 'failed';
    expect(second.phase.value).toBe('idle');

    runs.disposeAll();
  });

  it('同一个会话重复 ensure 拿到同一个实例', () => {
    const runs = useAgentRuns();
    expect(runs.ensure('c1')).toBe(runs.ensure('c1'));
    runs.disposeAll();
  });

  it('peek 不会凭空造实例（切到没跑过的会话不该多占内存）', () => {
    const runs = useAgentRuns();
    expect(runs.peek('c1')).toBeUndefined();
    runs.ensure('c2');
    expect(runs.peek('c1')).toBeUndefined();
    expect(runs.sessions.value.c1).toBeUndefined();
    runs.disposeAll();
  });

  it('reset 只清目标会话（不动另一个会话的状态）', () => {
    const runs = useAgentRuns();
    const first = runs.ensure('c1');
    const second = runs.ensure('c2');
    first.phase.value = 'failed';
    first.errorMessage.value = '上游超时';
    second.phase.value = 'failed';

    runs.reset('c1');
    expect(first.phase.value).toBe('idle');
    expect(first.errorMessage.value).toBe('');
    expect(second.phase.value).toBe('failed');

    runs.disposeAll();
  });

  it('runningIds 只包含正在流式执行的会话', () => {
    const runs = useAgentRuns();
    const first = runs.ensure('c1');
    runs.ensure('c2');
    expect(runs.runningIds.value).toEqual([]);

    first.streaming.value = true;
    expect(runs.runningIds.value).toEqual(['c1']);
    expect(runs.runningCount.value).toBe(1);

    runs.ensure('c2').streaming.value = true;
    expect(runs.runningIds.value.sort()).toEqual(['c1', 'c2']);
    expect(runs.runningCount.value).toBe(2);

    runs.disposeAll();
  });

  it('单轮运行（空 key）是独立的第三个实例，不和会话串味', () => {
    const runs = useAgentRuns();
    runs.ensure('');
    runs.ensure('c1');
    expect(runs.sessions.value['']).toBeDefined();
    expect(runs.sessions.value['']).not.toBe(runs.sessions.value.c1);
    expect(Object.keys(runs.sessions.value).sort()).toEqual(['', 'c1']);
    runs.disposeAll();
  });

  it('终态会带着会话 id 回调，用于给「不在场的会话」补气泡与提示', async () => {
    const settled: Array<[string, string]> = [];
    const runs = useAgentRuns({ onSettled: (conversationId, phase) => settled.push([conversationId, phase]) });

    runs.ensure('c1').phase.value = 'succeeded';
    runs.ensure('c2').phase.value = 'failed';
    await nextTick();

    expect(settled).toEqual([
      ['c1', 'succeeded'],
      ['c2', 'failed'],
    ]);
    runs.disposeAll();
  });

  it('中间的 running 状态不触发终态回调', async () => {
    const onSettled = vi.fn();
    const runs = useAgentRuns({ onSettled });
    runs.ensure('c1').phase.value = 'running';
    await nextTick();
    expect(onSettled).not.toHaveBeenCalled();
    runs.disposeAll();
  });

  it('drop 之后实例被移除，再次 ensure 会重建', () => {
    const runs = useAgentRuns();
    const first = runs.ensure('c1');
    runs.drop('c1');
    expect(runs.peek('c1')).toBeUndefined();
    expect(runs.sessions.value.c1).toBeUndefined();
    expect(runs.ensure('c1')).not.toBe(first);
    runs.disposeAll();
  });

  it('disposeAll 清空全部实例', () => {
    const runs = useAgentRuns();
    runs.ensure('c1');
    runs.ensure('c2');
    runs.disposeAll();
    expect(runs.sessions.value).toEqual({});
  });
});
