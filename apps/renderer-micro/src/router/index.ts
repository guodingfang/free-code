import { createRouter, createWebHistory, type RouteLocationNormalized, type Router } from 'vue-router';
import { qiankunWindow } from 'vite-plugin-qiankun/dist/helper';
import routes from './modules';

function describeRoute(to: RouteLocationNormalized): Record<string, unknown> {
  return {
    fullPath: to.fullPath,
    path: to.path,
    params: to.params,
    matched: to.matched.map((record) => record.path),
  };
}

function installRouteDebug(router: Router, base: string): void {
  // 导航明细只在 dev 打；失败 / 异常保留在 warn / error，生产也能排查
  router.beforeEach((to, from) => {
    if (!import.meta.env.DEV) return;
    console.info('[micro-router] 导航开始', {
      base,
      from: from.fullPath,
      to: describeRoute(to),
      href: window.location.href,
      poweredByQiankun: Boolean(qiankunWindow.__POWERED_BY_QIANKUN__),
      injectedPath: qiankunWindow.__INJECTED_PUBLIC_PATH_BY_QIANKUN__,
    });
  });

  router.afterEach((to, from, failure) => {
    if (failure) {
      console.warn('[micro-router] 导航失败', {
        from: from.fullPath,
        to: describeRoute(to),
        type: failure.type,
        message: failure.message,
      });
      return;
    }
    if (!import.meta.env.DEV) return;
    console.info('[micro-router] 导航完成', {
      to: describeRoute(to),
      catchAll: to.matched.every((record) => record.path.includes('pathMatch')),
    });
  });

  router.onError((error) => {
    console.error('[micro-router] 导航异常', error);
  });
}

export function createMicroRouter(base = '/'): Router {
  const router = createRouter({
    history: createWebHistory(base),
    routes,
  });
  installRouteDebug(router, base);
  return router;
}
