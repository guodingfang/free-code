import { onAuthExpired } from '@free-code/utils';
import { useUserStore } from '@free-code/store';
import { router, resetRouter } from '@/router';
import { store } from '@/store';
import { useMultiTagsStoreHook } from '@/store/modules/multiTags';
import { routerArrays } from '@/layout/types';
import { message } from '@/utils/message';

let redirecting = false;

/**
 * 登录彻底失效的唯一收尾点：清 store、清页签、重置路由、回登录页并带回跳地址。
 * 换牌失败在请求拦截器里发生，并发请求都会触发通知，靠 authRefresh 的凭据去重只处理一次。
 */
export function registerAdminAuthExpiryHandler(): void {
  onAuthExpired(() => {
    if (redirecting) return;
    // 已经在登录页（例如登录接口自己返回 1002）：不重复跳转
    if (router.currentRoute.value.path === '/login') return;
    redirecting = true;

    const redirect = router.currentRoute.value.fullPath;
    useUserStore(store).clearSession();
    message('登录已失效，请重新登录', { type: 'error' });

    // 过期常发生在路由守卫的 fetchUserInfo 里：同步导航会和守卫自己的 next 打架，
    // 清页签 / 重置路由 / 跳转统一推迟一个宏任务。
    window.setTimeout(() => {
      useMultiTagsStoreHook().handleTags('equal', [...routerArrays]);
      resetRouter();
      void router.replace({ path: '/login', query: { redirect } }).finally(() => {
        redirecting = false;
      });
    }, 0);
  });
}
