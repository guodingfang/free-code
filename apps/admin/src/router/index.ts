import NProgress from '@/utils/progress';
import { getConfig } from '@/config';
import { buildHierarchyTree } from '@/utils/tree';
import remainingRouter from './modules/remaining';
import { useMultiTagsStoreHook } from '@/store/modules/multiTags';
import { usePermissionStoreHook } from '@/store/modules/permission';
import { store } from '@/store';
import { useUserStore } from '@free-code/store';
import { isUrl, openLink, cloneDeep, isAllEmpty } from '@pureadmin/utils';
import { isUserInfoStale, markUserInfoFetched } from '@/utils/auth';
import { ascending, getHistoryMode, handleAliveRoute, formatTwoStageRoutes, formatFlatteningRoutes } from './utils';
import { type Router, type RouteRecordRaw, type RouteComponent, createRouter } from 'vue-router';

/** 自动导入 src/router/modules 下（任何嵌套级别）的全部静态路由，排除 remaining.ts */
const modules: Record<string, any> = import.meta.glob(['./modules/**/*.ts', '!./modules/**/remaining.ts'], {
  eager: true,
});

const routes = [];

Object.keys(modules).forEach((key) => {
  routes.push(modules[key].default);
});

/** 导出处理后的静态路由（三级及以上全部拍成二级） */
export const constantRoutes: Array<RouteRecordRaw> = formatTwoStageRoutes(
  formatFlatteningRoutes(buildHierarchyTree(ascending(routes.flat(Infinity)))),
);

/** 初始的静态路由，用于退出登录时重置路由 */
const initConstantRoutes: Array<RouteRecordRaw> = cloneDeep(constantRoutes);

/** 用于渲染菜单，保持原始层级 */
export const constantMenus: Array<RouteComponent> = ascending(routes.flat(Infinity)).concat(...remainingRouter);

/** 不参与菜单的路由 */
export const remainingPaths = remainingRouter.map((v) => v.path);

export const router: Router = createRouter({
  history: getHistoryMode(import.meta.env.VITE_ROUTER_HISTORY),
  routes: constantRoutes.concat(...(remainingRouter as any)),
  strict: true,
  scrollBehavior(to, from, savedPosition) {
    return new Promise((resolve) => {
      if (savedPosition) {
        return savedPosition;
      } else {
        if (from.meta.saveSrollTop) {
          const top: number = document.documentElement.scrollTop || document.body.scrollTop;
          resolve({ left: 0, top });
        }
      }
    });
  },
});

const loadedPaths = new Set<string>();

export function resetLoadedPaths() {
  loadedPaths.clear();
}

export function resetRouter() {
  router.clearRoutes();
  for (const route of initConstantRoutes.concat(...(remainingRouter as any))) {
    router.addRoute(route);
  }
  router.options.routes = formatTwoStageRoutes(
    formatFlatteningRoutes(buildHierarchyTree(ascending(routes.flat(Infinity)))),
  );
  usePermissionStoreHook().clearAllCachePage();
  resetLoadedPaths();
}

const whiteList = ['/login'];

router.beforeEach(async (to: ToRouteType, _from, next) => {
  to.meta.loaded = loadedPaths.has(to.path);

  if (!to.meta.loaded) {
    NProgress.start();
  }

  if (to.meta?.keepAlive) {
    handleAliveRoute(to, 'add');
    // 页面整体刷新和点击标签页刷新
    if (_from.name === undefined || _from.name === 'Redirect') {
      handleAliveRoute(to);
    }
  }

  const userStore = useUserStore(store);
  const externalLink = isUrl(to?.name as string);
  if (!externalLink) {
    to.matched.some((item) => {
      if (!item.meta.title) return '';
      const Title = getConfig().Title;
      if (Title) document.title = `${item.meta.title} | ${Title}`;
      else document.title = item.meta.title as string;
    });
  }

  if (userStore.isLogin) {
    // 刷新后 token 存在但 userInfo 为空 → 反查用户信息（permissions 供菜单/按钮权限过滤），
    // 并重建菜单（静态路由 + 菜单管理记录），否则权限过滤结果停留在空权限的旧值
    if (!userStore.userInfo) {
      try {
        await userStore.fetchUserInfo();
        markUserInfoFetched();
        await usePermissionStoreHook().refreshMenus();
      } catch {
        next({ path: '/login', query: { redirect: to.fullPath } });
        return;
      }
    } else if (isUserInfoStale()) {
      // 后端权限缓存 2h、只在登录 / `/auth/user` 时刷新：挂机久了按钮会误报 1003，
      // 这里按 30min 静默重拉一次，失败不拦导航（真正的失效由 1002 / 1003 收尾）
      try {
        await userStore.fetchUserInfo();
        markUserInfoFetched();
        await usePermissionStoreHook().refreshMenus();
      } catch {
        /* 传输层错误已提示；继续导航，后续请求命中 1002 / 1003 时再收尾 */
      }
    }
    // 菜单权限校验：meta.menuCode 无权限 → 403
    const menuCode = to.meta?.menuCode as string | undefined;
    if (menuCode && !userStore.hasPermission(menuCode)) {
      next({ path: '/403' });
      return;
    }
    // 已登录访问白名单（/login）→ 回到首页
    if (to.path === '/login') {
      next({ path: '/admin/dashboard' });
      return;
    }
    next();
    return;
  }

  if (to.path !== '/login') {
    if (whiteList.indexOf(to.path) !== -1) {
      next();
    } else {
      next({ path: '/login', query: { redirect: to.fullPath } });
    }
    return;
  }
  next();
});

router.afterEach((to) => {
  loadedPaths.add(to.path);
  NProgress.done();
});

export default router;
