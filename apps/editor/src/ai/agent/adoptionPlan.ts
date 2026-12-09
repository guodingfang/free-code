/**
 * 采用率上报的判定规则（纯函数）。
 *
 * 与 `adoptionReporter.ts` 分开：那个是胶水（读页面快照 + 发请求），
 * 这里是「该报什么」的规则，可单测且不依赖 store / api。
 *
 * 规则来源：
 * 1. 只有**真的保存成功**才报 asIs / edited —— 只应用不保存什么都不报（用户可能还在改）；
 * 2. asIs 还是 edited 用**应用那一刻**的快照做基线 —— 不能用 pageDirty 的保存基线，
 *    因为应用本身就会让它变脏；
 * 3. 关掉 AI 面板不算丢弃；只有「换了一版重新应用」才把上一版报 discarded。
 */

export type AdoptionAction = 'asIs' | 'edited' | 'discarded';

export interface PendingAdoption {
  /** Agent 的 run id：后端通过 X-Trace-Id 把它写进生成指标，能精确命中那一轮 */
  runId: string;
  /** 应用在哪个页面上：保存别的页面时不能把这条报上去 */
  pageId: string;
  /** 应用那一刻的整页快照：保存时逐字节比较即可判定有没有改过 */
  appliedSnapshot: string;
}

export interface AdoptionReport {
  runId: string;
  action: AdoptionAction;
  /** 采集按 (messageId, pageId) 配对，缺 pageId 就采不到样本 */
  pageId: string;
}

export interface ApplyTransition {
  /** 需要立刻上报的（上一版被新一版取代） */
  report: AdoptionReport | null;
  /** 新的待上报状态 */
  pending: PendingAdoption;
}

/**
 * 记录一次「应用到画布」。
 *
 * 同一 runId 重复应用不产生上报（用户可能点两次应用，那不是丢弃）；
 * 换了 runId 才把上一版按 `discarded` 报掉 —— 这正是「重新生成」的语义。
 */
export function planAgentApplied(
  previous: PendingAdoption | null,
  runId: string,
  pageId: string,
  snapshot: string,
): ApplyTransition {
  const pending: PendingAdoption = { runId, pageId, appliedSnapshot: snapshot };
  if (!previous || previous.runId === runId) return { report: null, pending };
  // 上一版属于它自己的页面：丢弃要报到它被应用的那个页面上
  return { report: { runId: previous.runId, action: 'discarded', pageId: previous.pageId }, pending };
}

/**
 * 保存成功时该报什么。
 *
 * 与「应用那一刻」的快照一致 → asIs（原样采用）；否则 edited。
 * **调用方必须在刷新脏基线之前调用**，否则比的是保存后的快照，永远判成 asIs。
 *
 * 返回 null 表示这条记录不属于当前页面（用户换了页面），不能上报 ——
 * 否则会把 A 页面的采用结果挂到 B 页面的生成上。
 */
export function planAdoptionOnSave(
  pending: PendingAdoption,
  pageId: string,
  currentSnapshot: string,
): AdoptionReport | null {
  if (pending.pageId !== pageId) return null;
  return {
    runId: pending.runId,
    action: currentSnapshot === pending.appliedSnapshot ? 'asIs' : 'edited',
    pageId: pending.pageId,
  };
}
