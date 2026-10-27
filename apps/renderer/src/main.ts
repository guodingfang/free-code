import { createApp } from 'vue';
import { createPinia } from 'pinia';
import { bootstrapFromTicket, configureUserAuthApi } from '@free-code/store';
import { dismissAppLoading } from '@free-code/utils';
import { currentUserApi, exchangeTicketApi, loginApi, logoutApi, requestTicketApi } from '@/api';
import App from './App';
import router from './router';
import { resolveTheme, darkTokens } from '@free-code/ui/src/Themes/varConfig';
import 'normalize.css';

// `@free-code/store` 不依赖任何一端的 api 层，鉴权 HTTP 由各应用注入（见 store 的 UserAuthApi）。
// 必须早于 bootstrapFromTicket —— 兑换票据会立刻用到它。
configureUserAuthApi({
  login: loginApi,
  fetchCurrentUser: currentUserApi,
  requestTicket: requestTicketApi,
  exchangeTicket: exchangeTicketApi,
  logout: logoutApi,
});

// 注入暗色主题 CSS 变量到 :root，供组件（如 Card）通过 var(--el-bg-color) 等引用
const themeVars = resolveTheme(darkTokens);
Object.entries(themeVars).forEach(([key, value]) => {
  document.documentElement.style.setProperty(key, value);
});
document.documentElement.classList.add('dark');
document.documentElement.setAttribute('data-vxe-ui-theme', 'dark');

/**
 * F-1：与 editor 同样的"先兑换、后 mount"（见 docs/F1票据登录态实施方案.md §4.4）。
 *
 * **区别在于这里不能失败**：renderer 还有一条对外分享轨——没有票据（外部访问者）、
 * 票据过期、或后端根本没有 exchange 接口（切回纯 mock 时是 404），都必须照常渲染。
 * `bootstrapFromTicket` 本身永不抛错、无票据即空操作，所以这里不需要再包一层 try/catch。
 */
(async () => {
  const pinia = createPinia();
  const app = createApp(App);
  app.use(pinia).use(router);
  await bootstrapFromTicket(pinia);
  app.mount('#app');
  /**
   * 首屏加载层（`index.html` 的 `#app-loading`）正常由视图在页面数据到位后收掉；
   * 下面两条只是兜底：没有匹配到路由（视图不会挂载）时立刻收，其它异常路径最多留 15s。
   */
  void router
    .isReady()
    .then(() => {
      if (!router.currentRoute.value.matched.length) dismissAppLoading();
    })
    .catch(() => dismissAppLoading());
  window.setTimeout(dismissAppLoading, 15000);
})();
