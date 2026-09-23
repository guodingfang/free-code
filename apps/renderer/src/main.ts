import { createApp } from 'vue';
import { createPinia } from 'pinia';
import { bootstrapFromTicket } from '@free-code/store';
import App from './App';
import router from './router';
import { resolveTheme, darkTokens } from '@free-code/ui/src/Themes/varConfig';
import 'normalize.css';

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
})();
