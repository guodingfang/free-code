/**
 * 采用率埋点：把「AI 结果被应用到画布」与「用户随后保存」关联起来。
 *
 * 三条规则（来自后端答复 §1.5 / §1.6）：
 * 1. 只有**真的保存成功**才上报 asIs / edited —— 只应用不保存什么都不报（用户可能还在改）；
 * 2. 判定 asIs 还是 edited 用**应用那一刻**的页面快照做基线，不能用 pageDirty 的保存基线
 *    （后者在应用之前就记下了，应用本身就会让它变脏）；
 * 3. 关掉 AI 面板**不算丢弃**；只有「换了一版重新应用 / 显式丢弃」才报 discarded。
 *
 * 埋点是旁路：任何失败都静默，绝不影响保存流程。
 */

import { reportAdoptionSafe, type AdoptionAction } from '@/api/modules/adoption';
import { serializePageSnapshot } from '@/composables/pageDirty';

interface PendingAdoption {
  runId: string;
  /** 应用那一刻的整页快照：保存时逐字节比较即可判定有没有改过 */
  appliedSnapshot: string;
}

let pending: PendingAdoption | null = null;

/**
 * 记录一次「应用到画布」。
 *
 * 若此前已有一份未保存的应用记录（用户换了一版重新应用），
 * 上一版按 `discarded` 上报——这正是「重新生成」的语义。
 */
export function markAgentApplied(runId: string): void {
  if (!runId) return;
  const previous = pending;
  if (previous && previous.runId !== runId) {
    void reportAdoptionSafe({ runId: previous.runId, action: 'discarded' });
  }
  pending = { runId, appliedSnapshot: serializePageSnapshot() };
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

  // 与「应用那一刻」的整页快照比较：一致 = 原样采用
  const unchanged = serializePageSnapshot() === current.appliedSnapshot;
  const action: AdoptionAction = unchanged ? 'asIs' : 'edited';
  await reportAdoptionSafe({ runId: current.runId, action });
  return action;
}
