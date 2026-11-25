import { ref } from 'vue';

/**
 * 当前页签。
 *
 * 刻意**不同步到路由**：页签是纯前端视图状态，写进 `?tab=` 会让地址栏变脏，
 * 也让人误以为可以深链。跨页签跳转（总览的「去评测 →」这类）用这个共享 ref，
 * 子页签直接调 `switchQualityTab`，不需要经过路由。
 */
export type QualityTabKey = 'overview' | 'quality' | 'eval' | 'evolve';

export const activeQualityTab = ref<QualityTabKey>('overview');

export function switchQualityTab(key: QualityTabKey): void {
  activeQualityTab.value = key;
}
