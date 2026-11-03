import { createApp } from 'vue';
import { createPinia } from 'pinia';
import { bootstrapFromTicket, configureUserAuthApi } from '@free-code/store';
import { dismissAppLoading } from '@free-code/utils';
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
  await bootstrapFromTicket(pinia);
  app.mount('#app');
  void router
    .isReady()
    .then(() => {
      if (!router.currentRoute.value.matched.length) dismissAppLoading();
    })
    .catch(() => dismissAppLoading());
  window.setTimeout(dismissAppLoading, 15000);
})();
