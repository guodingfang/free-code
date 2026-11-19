/**
 * 画布是否有未保存修改：比较「整页快照字符串」与最近一次保存 / 加载时的基线。
 *
 * 只用于提示（Agent 写页面前提醒先保存），不参与保存判定；页面体量大时也只在
 * 保存与确认弹框这类低频时机各序列化一次，不放进渲染路径。
 */

import { usePageStore } from '@free-code/store';

let baseline: string | null = null;

export function serializePageSnapshot(): string {
  return JSON.stringify(usePageStore().buildPageSnapshot());
}

/** 页面刚加载完 / 刚保存成功时调用：把当前状态记为干净基线 */
export function markPageClean(): void {
  baseline = serializePageSnapshot();
}

/** 没有基线（例如还没走 bootstrap）时按「干净」处理，避免首次进入就误报 */
export function isPageDirty(): boolean {
  if (baseline === null) return false;
  return serializePageSnapshot() !== baseline;
}
