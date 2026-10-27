import { createApp } from 'vue';
import { createPinia } from 'pinia';
import { bootstrapFromTicket, configureUserAuthApi, useUserStore } from '@free-code/store';
import { dismissAppLoading } from '@free-code/utils';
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
  /**
   * 刷新 / 直连时地址里没有票据：token 留在 localStorage（`isLogin` 为真），
   * 但 `userInfo` 只有兑换票据那条路才会被写入 —— 于是顶栏退化成「已登录」，
   * 保存 / 发布传给后端的 `operator` 也成了这个字面量。
   * 走 `fetchUserInfo`（它本就是「刷新后按 token 反查用户信息」的语义）补一次；
   * 有票据的入口已经在 exchangeTicket 里带回 user，不必重复请求。
   *
   * 不 await：它只影响顶栏与 operator，卡住首屏不值得。网络错误已被 catch 吞掉，
   * 业务失败（刷新也救不回来）由 store 自己登出。
   */
  const userStore = useUserStore(pinia);
  if (userStore.isLogin && !userStore.userInfo) {
    void userStore.fetchUserInfo().catch(() => undefined);
  }
  app.mount('#app');
  /**
   * 首屏加载层（`index.html` 的 `#app-loading`）正常由视图在数据到位后收掉；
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
