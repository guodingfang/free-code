import type { AgentConversationMessage } from '@free-code/ai/agent';

/** 打开会话时自动补结果的轮次上限：更老的留「查看这一轮结果」按钮，避免一次打出几十个请求 */
export const AUTO_TURN_LOAD_LIMIT = 8;

export interface CollectTurnRunIdsOptions {
  /** 跳过这一轮（通常是正在实时渲染的最新一轮，避免重复请求 + 重复渲染） */
  skipRunId?: string;
  /** 从新到旧最多取几轮 */
  limit?: number;
}

/**
 * 会话详情里的「可补全轮次」：assistant 消息、带 runId、去重，从新到旧。
 * 抽成纯函数是因为顺序与上限容易写错——反过来会先补最老的一轮，用户还是看不到最近的细节。
 */
export function collectTurnRunIds(
  messages: AgentConversationMessage[],
  options: CollectTurnRunIdsOptions = {},
): string[] {
  const limit = options.limit ?? AUTO_TURN_LOAD_LIMIT;
  const skipRunId = options.skipRunId || '';
  const seen = new Set<string>();
  const result: string[] = [];
  for (let index = messages.length - 1; index >= 0 && result.length < limit; index -= 1) {
    const message = messages[index];
    if (message.role === 'user') continue;
    const runId = message.runId || '';
    if (!runId || runId === skipRunId || seen.has(runId)) continue;
    seen.add(runId);
    result.push(runId);
  }
  return result;
}
