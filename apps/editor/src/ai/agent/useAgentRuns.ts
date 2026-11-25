/**
 * 按会话管理多个 Agent 运行实例：每个会话各持一个 `createAgentRunSession`，
 * 所以可以同时开多个会话各跑一轮（总量受 `@free-code/ai/concurrency` 的 3 个额度约束）。
 *
 * 会话 id 为空（`''`）的那个实例留给「单轮运行」：建会话失败时降级用，
 * 它同样挂在「新会话」这个视图上，切走再回来还能看到。
 */

import { computed, effectScope, onBeforeUnmount, shallowRef, type EffectScope } from 'vue';
import { createAgentRunSession, type AgentPhase, type AgentRunSession } from './useAgentRun';

export type AgentRunSessions = Record<string, AgentRunSession>;

export interface UseAgentRunsOptions {
  /** 任一会话到达终态时回调（补回复气泡、刷新列表、提示不在场的那一轮） */
  onSettled?: (conversationId: string, phase: AgentPhase) => void;
  /** 参考图失效：面板清缩略图并提示重传 */
  onImagesExpired?: () => void;
}

export function useAgentRuns(options: UseAgentRunsOptions = {}) {
  /** key = conversationId（`''` = 单轮运行） */
  const sessions = shallowRef<AgentRunSessions>({});
  const scopes = new Map<string, EffectScope>();

  const runningIds = computed(() =>
    Object.entries(sessions.value)
      .filter(([, session]) => session.streaming.value)
      .map(([conversationId]) => conversationId),
  );
  const runningCount = computed(() => runningIds.value.length);

  /** 取某个会话的运行实例；不存在时按需创建（面板读状态时不会因为没跑过而拿到 undefined） */
  function ensure(conversationId: string): AgentRunSession {
    const existing = sessions.value[conversationId];
    if (existing) return existing;
    // 每个实例一个独立 scope：销毁时连内部的 watch 一起回收，不影响其它会话
    const scope = effectScope(true);
    const session = scope.run(() =>
      createAgentRunSession({
        onSettled: (phase) => options.onSettled?.(conversationId, phase),
        ...(options.onImagesExpired ? { onImagesExpired: options.onImagesExpired } : {}),
      }),
    ) as AgentRunSession;
    scopes.set(conversationId, scope);
    sessions.value = { ...sessions.value, [conversationId]: session };
    return session;
  }

  /** 只读获取：不创建实例，用于「这个会话有没有在跑」这类判断 */
  function peek(conversationId: string): AgentRunSession | undefined {
    return sessions.value[conversationId];
  }

  function isStreaming(conversationId: string): boolean {
    return Boolean(sessions.value[conversationId]?.streaming.value);
  }

  /** 重置某个会话的运行状态（不动其它会话） */
  function reset(conversationId: string) {
    sessions.value[conversationId]?.reset();
  }

  /** 丢弃某个会话的实例（取消订阅 + 释放定时器），实例会被下一次 `ensure` 重新建 */
  function drop(conversationId: string) {
    const session = sessions.value[conversationId];
    if (!session) return;
    session.dispose();
    scopes.get(conversationId)?.stop();
    scopes.delete(conversationId);
    const next = { ...sessions.value };
    delete next[conversationId];
    sessions.value = next;
  }

  function disposeAll() {
    Object.keys(sessions.value).forEach((conversationId) => {
      sessions.value[conversationId].dispose();
      scopes.get(conversationId)?.stop();
    });
    scopes.clear();
    sessions.value = {};
  }

  onBeforeUnmount(disposeAll);

  return {
    sessions,
    runningIds,
    runningCount,
    ensure,
    peek,
    isStreaming,
    reset,
    drop,
    disposeAll,
  };
}

export type AgentRunsManager = ReturnType<typeof useAgentRuns>;
