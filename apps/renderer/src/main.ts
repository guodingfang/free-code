import { createApp } from 'vue';
import { createPinia } from 'pinia';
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

const app = createApp(App);
app.use(createPinia()).use(router);
app.mount('#app');
