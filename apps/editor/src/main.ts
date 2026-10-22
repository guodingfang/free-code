import { createApp } from 'vue';
import { createPinia } from 'pinia';
import { bootstrapFromTicket, configureUserAuthApi } from '@free-code/store';
import { currentUserApi, exchangeTicketApi, loginApi, logoutApi, requestTicketApi } from '@/api';
import App from '@/App';
import router from '@/router';
// Tailwind v4 入口（theme + utilities + normalize 进 base 层），见 src/style/tailwind.css
import './style/tailwind.css';
// Element Plus 内部节点的皮肤层（普通 CSS，不进 @layer：需要压过 EP 自身的未分层样式）
import './style/element-plus-skin.css';

// `@free-code/store` 不依赖任何一端的 api 层，鉴权 HTTP 由各应用注入（见 store 的 UserAuthApi）。
// 必须早于 bootstrapFromTicket —— 兑换票据会立刻用到它。
configureUserAuthApi({
  login: loginApi,
  fetchCurrentUser: currentUserApi,
  requestTicket: requestTicketApi,
  exchangeTicket: exchangeTicketApi,
  logout: logoutApi,
});

/**
 * F-1：票据兑换必须早于首个业务请求（见 docs/F1票据登录态实施方案.md §5.2）。
 * editor 的 `views/editor` 在 onMounted 里就发 `getPage` / `fetchConfigs`，所以唯一稳妥的
 * 时序是"mount 之前完成兑换"——`mount` 挪到最后一行就是这个原因，别把它提回去。
 *
 * 无票据（直连网址）与兑换失败都不阻塞启动：`bootstrapFromTicket` 永不抛错。
 * 用 IIFE 而不是 top-level await：TLA 会把"构建目标不能降级"变成一条隐式约束。
 */
(async () => {
  const pinia = createPinia();
  const app = createApp(App);
  app.use(pinia).use(router);
  await bootstrapFromTicket(pinia);
  app.mount('#app');
})();
