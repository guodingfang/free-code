/**
 * AI 并发闸门：同一时刻最多 3 个 AI 请求在跑（Agent 运行 + 各处的 AI 内联助手）。
 *
 * 由 `streamAiChatEvents` / `streamAgentRunEvents` 在最外层统一 acquire / release，
 * 所以所有调用方（约 10 个入口）不需要各自写守卫；超出上限时抛 `AiConcurrencyError`，
 * 上游按普通错误展示即可。
 */

/** 允许同时进行的 AI 请求数 */
export const AI_MAX_CONCURRENT = 3;

let active = 0;

/** 当前在跑的 AI 请求数（只读快照，供提示文案与调试） */
export function aiActiveCount(): number {
  return active;
}

export function aiAvailableSlots(): number {
  return Math.max(AI_MAX_CONCURRENT - active, 0);
}

export class AiConcurrencyError extends Error {
  readonly code = 429;
  readonly limit: number;

  constructor(limit: number = AI_MAX_CONCURRENT) {
    super(`同时进行的 AI 请求已达上限（${limit} 个），请等其中一个完成后再试`);
    this.name = 'AiConcurrencyError';
    this.limit = limit;
  }
}

/**
 * 申请一个并发位；满了返回 `null`（不抛错，调用方自己决定提示方式）。
 * 返回值是释放函数，**必须**在 finally 里调用，且重复调用是安全的。
 */
export function tryAcquireAiSlot(): (() => void) | null {
  if (active >= AI_MAX_CONCURRENT) return null;
  active += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    active = Math.max(active - 1, 0);
  };
}

/** 申请不到就抛 `AiConcurrencyError`：流式入口用它，省掉每处的分支 */
export function acquireAiSlot(): () => void {
  const release = tryAcquireAiSlot();
  if (!release) throw new AiConcurrencyError();
  return release;
}

/** 仅供测试使用：把计数清零，避免用例之间互相污染 */
export function resetAiConcurrency(): void {
  active = 0;
}
