// 必须是第一条 import：早于 vue-router 的 createWebHistory 撕掉 URL 里的 #ticket=，
// 否则首跳会把这条 fullPath 写回地址栏，刷新时拿同一张一次性票据再兑换一次（1002）
import { bootTicket } from '@free-code/utils/bootTicket';
import { createApp } from 'vue';
import { createPinia } from 'pinia';
import { isPreviewEnv } from '@free-code/types';
import { bootstrapFromTicket, configureUserAuthApi } from '@free-code/store';
import { dismissAppLoading } from '@free-code/utils';
import { prefetchPageRuntime } from '@free-code/renderer/runtime';
import { currentUserApi, exchangeTicketApi, loginApi, logoutApi, requestTicketApi } from '@/api';
import App from './App';
import router from './router';
import { resolveTheme, darkTokens } from '@free-code/ui/src/Themes/varConfig';
import 'normalize.css';

configureUserAuthApi({
  login: loginApi,
  fetchCurrentUser: currentUserApi,
  requestTicket: requestTicketApi,
  exchangeTicket: exchangeTicketApi,
  logout: logoutApi,
});

const themeVars = resolveTheme(darkTokens);
Object.entries(themeVars).forEach(([key, value]) => {
  document.documentElement.style.setProperty(key, value);
});
document.documentElement.classList.add('dark');
document.documentElement.setAttribute('data-vxe-ui-theme', 'dark');

(async () => {
  const pinia = createPinia();
  const app = createApp(App);
  app.use(pinia).use(router);
  await bootstrapFromTicket(pinia, bootTicket);
  // 与路由 chunk 下载并行取数：视图挂载后复用同一个 in-flight 请求（/home 不取页面数据）
  if (!window.location.pathname.startsWith('/home')) {
    const params = new URLSearchParams(window.location.search);
    const envParam = params.get('env');
    // 与视图同口径：`id` 是后端参数名，`moduleSlug + path` 是按路径调试
    void prefetchPageRuntime({
      pageId: params.get('pageId') ?? params.get('id') ?? undefined,
      moduleSlug: params.get('moduleSlug') ?? undefined,
      pagePath: params.get('path') ?? undefined,
      pageEnv: isPreviewEnv(envParam) ? envParam : undefined,
      themeModuleId: params.get('moduleId') ?? undefined,
      fallbackToDemo: true,
      trackVisit: true,
    });
  }
  app.mount('#app');
  void router
    .isReady()
    .then(() => {
      if (!router.currentRoute.value.matched.length) dismissAppLoading();
    })
    .catch(() => dismissAppLoading());
  window.setTimeout(dismissAppLoading, 15000);
})();
