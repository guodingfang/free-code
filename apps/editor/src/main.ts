// 必须是第一条 import：早于 vue-router 的 createWebHistory 撕掉 URL 里的 #ticket=，
// 否则首跳会把这条 fullPath 写回地址栏，刷新时拿同一张一次性票据再兑换一次（1002）
import { bootTicket } from '@free-code/utils/bootTicket';
import { createApp } from 'vue';
import { createPinia } from 'pinia';
import { configureAiRuntime } from '@free-code/ai/runtime';
import { bootstrapFromTicket, configureUserAuthApi, useUserStore } from '@free-code/store';
import { dismissAppLoading, getAccessToken } from '@free-code/utils';
import { currentUserApi, exchangeTicketApi, getAiConfigApi, loginApi, logoutApi, requestTicketApi } from '@/api';
import App from '@/App';
import router from '@/router';
import { prefetchPageBootstrap } from '@/composables/editorBootstrapPrefetch';
import { registerEditorAuthExpiryHandler } from '@/utils/authExpiry';
// Tailwind v4 入口（theme + utilities + normalize 进 base 层），见 src/style/tailwind.css
import './style/tailwind.css';
// Element Plus 内部节点的皮肤层（普通 CSS，不进 @layer：需要压过 EP 自身的未分层样式）
import './style/element-plus-skin.css';
// 画布内 iframe / 子应用的指针事件屏蔽（编辑器专属，不影响预览与渲染器）
import './style/canvas-embed.css';

// `@free-code/store` 不依赖任何一端的 api 层，鉴权 HTTP 由各应用注入（见 store 的 UserAuthApi）。
// 必须早于 bootstrapFromTicket —— 兑换票据会立刻用到它。
configureUserAuthApi({
  login: loginApi,
  fetchCurrentUser: currentUserApi,
  requestTicket: requestTicketApi,
  exchangeTicket: exchangeTicketApi,
  logout: logoutApi,
});

// `@free-code/ai` 不直连任何一端的 api 层：能力探测与流式鉴权由应用注入。
configureAiRuntime({
  fetchConfig: getAiConfigApi,
  accessToken: getAccessToken,
  apiBaseURL: import.meta.env.VITE_BASE_URL || '/api',
});

/**
 * 票据兑换必须早于首个业务请求，所以 mount 放最后；用 IIFE 避免 TLA 约束构建目标。
 */
(async () => {
  const pinia = createPinia();
  const app = createApp(App);
  app.use(pinia).use(router);
  // 必须早于 bootstrapFromTicket：票据兑换就要发请求，换牌失败时得有全局收尾
  registerEditorAuthExpiryHandler(pinia);
  await bootstrapFromTicket(pinia, bootTicket);
  /**
   * 刷新 / 直连时没有票据：补一次 userInfo；不 await（只影响顶栏），失败由 store 登出。
   */
  const userStore = useUserStore(pinia);
  if (userStore.isLogin && !userStore.userInfo) {
    void userStore.fetchUserInfo().catch(() => undefined);
  }
  // 与路由 chunk 下载并行取数：pageId 直接读地址栏，视图挂载后复用同一个 in-flight 请求
  if (window.location.pathname.startsWith('/editor')) {
    const initialPageId = new URLSearchParams(window.location.search).get('pageId');
    if (initialPageId) void prefetchPageBootstrap(initialPageId);
  }
  app.mount('#app');
  /**
   * 首屏加载层兜底：无匹配路由立刻收，其余异常路径最多留 15s。
   */
  void router
    .isReady()
    .then(() => {
      if (!router.currentRoute.value.matched.length) dismissAppLoading();
    })
    .catch(() => dismissAppLoading());
  window.setTimeout(dismissAppLoading, 15000);
})();
