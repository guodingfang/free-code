/**
 * 采用率埋点：把「AI 结果被应用到画布」与「用户随后保存」关联起来。
 *
 * 规则在 `adoptionPlan.ts`（纯函数，可单测）；这里只做两件事：
 * 读页面快照、发请求。埋点是旁路 —— 任何失败都静默，绝不影响保存流程。
 */

import { reportAdoptionSafe } from '@/api/modules/adoption';
import { serializePageSnapshot } from '@/composables/pageDirty';
import { planAdoptionOnSave, planAgentApplied, type AdoptionAction, type PendingAdoption } from './adoptionPlan';

let pending: PendingAdoption | null = null;

/** 记录一次「应用到画布」；换了一版重新应用时把上一版按 discarded 报掉 */
export function markAgentApplied(runId: string): void {
  if (!runId) return;
  const transition = planAgentApplied(pending, runId, serializePageSnapshot());
  pending = transition.pending;
  if (transition.report) {
    void reportAdoptionSafe({ runId: transition.report.runId, action: transition.report.action });
  }
}

/**
 * 保存成功后调用（**必须在 markPageClean 之前**，否则基线被刷新就判不出有没有改过）。
 *
 * 返回上报的 action，便于单测断言；没有待上报记录时返回 null。
 */
export async function reportAdoptionOnSave(): Promise<AdoptionAction | null> {
  const current = pending;
  if (!current) return null;
  pending = null;

  const report = planAdoptionOnSave(current, serializePageSnapshot());
  await reportAdoptionSafe({ runId: report.runId, action: report.action });
  return report.action;
}
