import { type RouterHistory, createWebHistory, createWebHashHistory } from 'vue-router';

/**
 * 缺省 h5：`VITE_ROUTER_HISTORY` 漏配时返回 undefined 会让 createRouter 直接抛错、首屏白屏。
 */
function getHistoryMode(routerHistory?: string): RouterHistory {
  const [leftMode, rightMode] = (routerHistory || 'h5').split(',');
  if (leftMode === 'hash') {
    return rightMode ? createWebHashHistory(rightMode) : createWebHashHistory('');
  }
  if (leftMode === 'h5') {
    return rightMode ? createWebHistory(rightMode) : createWebHistory('');
  }
  return createWebHistory('');
}

export { getHistoryMode };
