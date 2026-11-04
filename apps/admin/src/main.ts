import App from './App.vue';
import router from './router';
import { setupStore } from '@/store';
import { getPlatformConfig } from './config';
import { createApp, type Directive } from 'vue';
import { useElementPlus } from '@/plugins/elementPlus';
import { injectResponsiveStorage } from '@/utils/responsive';
import { usePermissionStoreHook } from '@/store/modules/permission';
import { configureAiRuntime } from '@free-code/ai/assistant';
import { configureUserAuthApi } from '@free-code/store';
import { getAccessToken } from '@free-code/utils';
import { useTheme } from '@free-code/ui/src/Themes/themeState';
import { currentUserApi, exchangeTicketApi, getAiConfigApi, loginApi, logoutApi, requestTicketApi } from '@/api';
import { registerAdminAuthExpiryHandler } from '@/utils/authExpiry';

// 语义 token 由 themeState 在模块加载时内联到 <html>。显式引入一次，
// 保证首屏（不经过 @free-code/ui 组件的页面，如登录页）也拿到完整的浅/深色变量。
useTheme();

// Tailwind 入口必须最先引入：@layer 顺序（theme/base/components/utilities）在这里声明，
// 后面 reset.scss 的 `@layer base` 依赖它；放最后会让 base 层排到 utilities 之后。
import './style/tailwind.css';
// 引入重置样式（整份在 @layer base 内）
import './style/reset.scss';
// 导入公共样式
import './style/index.scss';
import 'element-plus/dist/index.css';
// 导入字体图标
import './assets/iconfont/iconfont.js';
import './assets/iconfont/iconfont.css';

// `@free-code/store` 不依赖任何一端的 api 层，鉴权 HTTP 由各应用注入（见 store 的 UserAuthApi）。
// 放在模块顶层：路由守卫会在首次导航里调用 fetchUserInfo，必须早于那时完成注册。
configureUserAuthApi({
  login: loginApi,
  fetchCurrentUser: currentUserApi,
  requestTicket: requestTicketApi,
  exchangeTicket: exchangeTicketApi,
  logout: logoutApi,
});

// `@free-code/ai` 不直连任何一端的 api 层：能力探测与流式鉴权由应用注入
configureAiRuntime({
  fetchConfig: getAiConfigApi,
  accessToken: getAccessToken,
  apiBaseURL: import.meta.env.VITE_BASE_URL || '/api',
});

const app = createApp(App);

// 自定义指令（v-auth / v-perms / v-copy / v-longpress / v-optimize / v-ripple / v-loading）
import * as directives from '@/directives';
Object.keys(directives).forEach((key) => {
  app.directive(key, (directives as { [key: string]: Directive })[key]);
});

// 全局注册@iconify/vue图标库
import { IconifyIconOffline, IconifyIconOnline, FontIcon } from './components/ReIcon';
app.component('IconifyIconOffline', IconifyIconOffline);
app.component('IconifyIconOnline', IconifyIconOnline);
app.component('FontIcon', FontIcon);

// 全局注册按钮级别权限组件
import { Auth } from '@/components/ReAuth';
import { Perms } from '@/components/RePerms';
app.component('Auth', Auth);
app.component('Perms', Perms);

// 全局注册vue-tippy
import 'tippy.js/dist/tippy.css';
import 'tippy.js/themes/light.css';
import VueTippy from 'vue-tippy';
app.use(VueTippy);

getPlatformConfig(app).then((config) => {
  setupStore(app);
  // 过期收尾必须早于首次导航：守卫里的 fetchUserInfo 就可能触发换牌失败
  registerAdminAuthExpiryHandler();
  app.use(router);
  // 静态路由菜单接线：constantMenus → wholeMenus/flatteningRoutes（无 initRouter，
  // 登录后与路由守卫 fetchUserInfo 分支会按最新 permissions 重新调用）
  usePermissionStoreHook().handleWholeMenus([]);
  router.isReady().then(() => {
    injectResponsiveStorage(app, config);
    app.use(useElementPlus);
    app.mount('#app');
  });
});
