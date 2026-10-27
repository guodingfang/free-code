/**
 * 首屏加载层（`index.html` 里内联的 `#app-loading`）的收尾工具。
 *
 * 加载层本身是纯静态 HTML + 内联 CSS：主包（Vue + Element Plus，编辑端还带 echarts / vxe / monaco）
 * 下载执行完之前没有任何 JS 能画东西，只能靠 HTML 先给一块确定的首屏。
 */

/** 与各 app 的 `index.html` 保持一致 */
const APP_LOADING_ID = 'app-loading';
/** 与 `index.html` 里 `#app-loading` 的 transition 时长一致 */
const APP_LOADING_FADE_MS = 220;
/** 最短展示时长：数据回来得太快时不要让加载层只闪一帧（比闪一下更难看） */
const APP_LOADING_MIN_VISIBLE_MS = 360;

/** 模块求值时刻 ≈ 主包开始执行时刻，用来估算加载层已经展示了多久 */
const appLoadingStartedAt = typeof performance === 'undefined' ? 0 : performance.now();

/**
 * 收起首屏加载层。
 *
 * 调用时机是「首个路由的数据到位」，不是 `app.mount()` —— 先 mount 再等数据的话，
 * 用户看到的是空壳，比加载层更像卡死。重复调用（含兜底定时器）安全。
 */
export function dismissAppLoading() {
  const element = document.getElementById(APP_LOADING_ID);
  if (!element) return;
  // 已经进入收尾流程：兜底定时器与视图的正常调用可能都会进来
  if (element.dataset.state === 'dismissing') return;
  element.dataset.state = 'dismissing';

  const elapsed = (typeof performance === 'undefined' ? 0 : performance.now()) - appLoadingStartedAt;
  const remaining = Math.max(0, APP_LOADING_MIN_VISIBLE_MS - elapsed);

  window.setTimeout(() => {
    element.classList.add('is-dismissed');
    element.setAttribute('aria-hidden', 'true');
    window.setTimeout(() => {
      element.remove();
      // 只给加载层的配色钩子，收尾后一并摘掉，不留在 <html> 上
      document.documentElement.removeAttribute('data-app-loading');
    }, APP_LOADING_FADE_MS);
  }, remaining);
}
