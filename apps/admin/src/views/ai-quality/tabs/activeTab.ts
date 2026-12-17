import { ref } from 'vue';

/**
 * 当前页签：3 个（记忆 / 质量 / 评测），记忆是默认。
 *
 * 刻意**不同步到路由**：页签是纯前端视图状态，写进 `?tab=` 会让地址栏变脏，
 * 也让人误以为可以深链。跨页签跳转（「去评测 →」这类）用这个共享 ref，
 * 子页签直接调 `switchQualityTab`，不需要经过路由。
 */
export type QualityTabKey = 'evolve' | 'quality' | 'eval';

export const activeQualityTab = ref<QualityTabKey>('evolve');

/** 评测页内的分段（可用率回归 / 评测用例） */
export type EvalSegmentKey = 'regression' | 'cases';

export const activeEvalSegment = ref<EvalSegmentKey>('regression');

/**
 * 从别处跳进来时要打开的那道题（页面列表「已是一道题 · 查看」）。
 * 题库页消费后清空，避免下次进来又弹一次。
 */
export const pendingFocusCaseId = ref('');

export function switchQualityTab(key: QualityTabKey): void {
  activeQualityTab.value = key;
}

/** 跳到「评测 → 题库」并定位到某道题 */
export function openEvalCase(caseId: string): void {
  activeEvalSegment.value = 'cases';
  pendingFocusCaseId.value = caseId;
  activeQualityTab.value = 'eval';
}
