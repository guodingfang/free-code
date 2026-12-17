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

import { reportAdoptionApi, type AdoptionMemory } from '@/api/modules/adoption';
import { serializePageSnapshot } from '@/composables/pageDirty';
import { planAdoptionOnSave, planAgentApplied, type AdoptionAction, type PendingAdoption } from './adoptionPlan';

let pending: PendingAdoption | null = null;

export interface AdoptionSaveReport {
  action: AdoptionAction;
  memories: AdoptionMemory[];
}

/** 记录一次「应用到画布」；换了一版重新应用时把上一版按 discarded 报掉 */
export function markAgentApplied(runId: string, pageId: string): void {
  if (!runId || !pageId) return;
  const transition = planAgentApplied(pending, runId, pageId, serializePageSnapshot());
  pending = transition.pending;
  if (transition.report) {
    // discarded 只是「换了一版」，采集失败也不影响用户；吞掉错误即可
    void reportAdoptionApi({
      runId: transition.report.runId,
      action: transition.report.action,
      pageId: transition.report.pageId,
    }).catch(() => undefined);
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
 * 返回上报的 action 与本次生成注入的记忆；没有待上报记录或不属于当前页面时返回 null。
 */
export async function reportAdoptionOnSave(pageId: string): Promise<AdoptionSaveReport | null> {
  const current = pending;
  if (!current) return null;

  const report = planAdoptionOnSave(current, pageId, serializePageSnapshot());
  // 换了页面：这条记录不属于当前页面，丢弃（否则会挂到别的生成上）
  if (!report) {
    pending = null;
    return null;
  }
  // pageId 必传：采集按 (messageId, pageId) 配对，缺了采不到样本
  try {
    const result = await reportAdoptionApi({
      runId: report.runId,
      action: report.action,
      pageId: report.pageId,
    });
    warnCaptureOnce(result?.captureReason ?? null);
    return { action: report.action, memories: result?.memories ?? [] };
  } catch {
    // 埋点是旁路，失败不影响保存
    return { action: report.action, memories: [] };
  }
}

/** `no_pageId` 只提示一次：每次都弹会变成噪音，而用户只需要知道「这样采不到」 */
let captureWarned = false;

function warnCaptureOnce(reason: string | null): void {
  if (!reason || captureWarned) return;
  if (reason === 'no_pageId') {
    captureWarned = true;
    // 采集是旁路：只说一次（warn 不需要 eslint-disable）
    console.warn('[adoption] 保存时未关联页面（no_pageId），本次未采集样本');
  } else if (reason.startsWith('error:')) {
    // 采集内部异常不打扰用户，只留日志

    console.warn('[adoption] 采集异常', reason);
  }
}
