import { createApp } from 'vue';
import { createPinia } from 'pinia';
import { bootstrapFromTicket } from '@free-code/store';
import App from '@/App';
import router from '@/router';
import 'normalize.css';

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
