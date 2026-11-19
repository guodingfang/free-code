import { describe, expect, it } from 'vitest';
import type { AgentConversationMessage } from '../../packages/ai/src/agent';
import { AUTO_TURN_LOAD_LIMIT, collectTurnRunIds } from '../../apps/editor/src/ai/agent/turnRuns';

const user = (id: string): AgentConversationMessage => ({ id, role: 'user', content: id, createdAt: '' });
const assistant = (id: string, runId?: string): AgentConversationMessage => ({
  id,
  role: 'assistant',
  content: id,
  createdAt: '',
  ...(runId ? { runId } : {}),
});

describe('collectTurnRunIds · 打开会话时补哪些轮次', () => {
  it('从新到旧排列：最近的轮次先补，否则用户还是看不到最新细节', () => {
    const ids = collectTurnRunIds([
      user('u1'),
      assistant('a1', 'r1'),
      user('u2'),
      assistant('a2', 'r2'),
      user('u3'),
      assistant('a3', 'r3'),
    ]);
    expect(ids).toEqual(['r3', 'r2', 'r1']);
  });

  it('跳过正在实时渲染的那一轮，避免重复请求与重复渲染', () => {
    const ids = collectTurnRunIds([assistant('a1', 'r1'), assistant('a2', 'r2')], { skipRunId: 'r2' });
    expect(ids).toEqual(['r1']);
  });

  it('忽略没有 runId 的助手消息（升级前的历史 / 本地追加的气泡）', () => {
    const ids = collectTurnRunIds([assistant('a1', 'r1'), assistant('a2'), assistant('a3', 'r3')]);
    expect(ids).toEqual(['r3', 'r1']);
  });

  it('同一个 Run 只补一次', () => {
    const ids = collectTurnRunIds([assistant('a1', 'r1'), assistant('a2', 'r1')]);
    expect(ids).toEqual(['r1']);
  });

  it('默认只补最近 8 轮，更老的留给按钮按需加载', () => {
    const messages = Array.from({ length: 20 }, (_, index) => assistant(`a${index}`, `r${index}`));
    const ids = collectTurnRunIds(messages);
    expect(ids).toHaveLength(AUTO_TURN_LOAD_LIMIT);
    expect(ids[0]).toBe('r19');
    expect(ids).not.toContain('r11');
  });

  it('用户消息不会占额度', () => {
    const ids = collectTurnRunIds([user('u1'), assistant('a1', 'r1'), user('u2')], { limit: 1 });
    expect(ids).toEqual(['r1']);
  });

  it('空列表与空 runId 都安全', () => {
    expect(collectTurnRunIds([])).toEqual([]);
    expect(collectTurnRunIds([assistant('a1', '')])).toEqual([]);
    expect(collectTurnRunIds([assistant('a1', 'r1')], { limit: 0 })).toEqual([]);
  });
});
