/**
 * 采用率埋点：把「AI 结果被应用到画布」与「用户随后保存」关联起来。
 *
 * 规则在 `adoptionPlan.ts`（纯函数，可单测）；这里只做两件事：
 * 读页面快照、发请求。埋点是旁路 —— 任何失败都静默，绝不影响保存流程。
 *
 * **每次保存都重报**，不是只在首次保存报一次：
 * 后端 last-wins，所以「应用 → 保存(asIs) → 继续大改 → 再保存」最终会落成 `edited`。
 * 只报首次的话那条记录永远是 `asIs`，会高估原样采用率。
 */

import { reportAdoptionSafe } from '@/api/modules/adoption';
import { serializePageSnapshot } from '@/composables/pageDirty';
import { planAdoptionOnSave, planAgentApplied, type AdoptionAction, type PendingAdoption } from './adoptionPlan';

let pending: PendingAdoption | null = null;

/** 记录一次「应用到画布」；换了一版重新应用时把上一版按 discarded 报掉 */
export function markAgentApplied(runId: string, pageId: string): void {
  if (!runId || !pageId) return;
  const transition = planAgentApplied(pending, runId, pageId, serializePageSnapshot());
  pending = transition.pending;
  if (transition.report) {
    void reportAdoptionSafe({ runId: transition.report.runId, action: transition.report.action });
  }
}

/** 清空待上报状态：页面重新加载 / 切到别的页面时调用，避免把旧结果报到新页面 */
export function resetAdoptionTracking(): void {
  pending = null;
}

/**
 * 保存成功后调用（**必须在 markPageClean 之前**，否则基线被刷新就判不出有没有改过）。
 *
 * 不清空 `pending`：后续再保存会重新比较并上报，让 `asIs` → `edited` 的改动能被记录。
 * 上报是幂等的（后端以最后一次为准），重复上报同一结果没有副作用。
 *
 * 返回上报的 action，便于单测断言；没有待上报记录或不属于当前页面时返回 null。
 */
export async function reportAdoptionOnSave(pageId: string): Promise<AdoptionAction | null> {
  const current = pending;
  if (!current) return null;

  const report = planAdoptionOnSave(current, pageId, serializePageSnapshot());
  // 换了页面：这条记录不属于当前页面，丢弃（否则会挂到别的生成上）
  if (!report) {
    pending = null;
    return null;
  }
  await reportAdoptionSafe({ runId: report.runId, action: report.action });
  return report.action;
}
