/**
 * 按需 chunk 的加载策略：失败自动重试一次（dev 下依赖重新预构建会短暂 504）。
 *
 * 抽成纯函数的原因：Vue 的 `defineAsyncComponent` 不给 errorComponent 传 retry，
 * 之前那份「按钮无反应」的实现没有任何可测的边界；这里至少能把重试次数与错误原文钉住。
 */

export type PanelLoadResult<T> = { ok: true; value: T } | { ok: false; reason: string };

export async function loadChunkWithRetry<T>(load: () => Promise<T>, maxAttempts = 2): Promise<PanelLoadResult<T>> {
  let reason = '';
  for (let attempt = 1; attempt <= Math.max(maxAttempts, 1); attempt += 1) {
    try {
      return { ok: true, value: await load() };
    } catch (error) {
      reason = error instanceof Error ? error.message : String(error ?? '');
    }
  }
  return { ok: false, reason };
}
