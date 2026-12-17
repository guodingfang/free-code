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

/**
 * 反查用户信息失败后的冷却窗口。
 *
 * 服务端没起来时 `fetchUserInfo` 会一直抛错，而这时 token 还在、userInfo 仍为空，
 * 守卫每次导航都会再拉一次；再加上「失败就 next 到 /login」会把 redirect 一层层套进
 * query（/login?redirect=/login?redirect=…），形成每次都发一次 /auth/user 的死循环，
 * 而且是微任务驱动的，定时器都轮不到执行，页面直接卡死。冷却窗口掐掉这条放大链路。
 */
const USER_INFO_RETRY_COOLDOWN_MS = 30_000;
let userInfoFailedAt = 0;

function canRetryUserInfo(): boolean {
  return Date.now() - userInfoFailedAt > USER_INFO_RETRY_COOLDOWN_MS;
}

/** 回登录页只带一层原始路径；目标本身是 /login 时不带 query，避免 redirect 层层嵌套 */
function loginRedirectOf(to: ToRouteType) {
  return to.path === '/login' ? { path: '/login' } : { path: '/login', query: { redirect: to.fullPath } };
}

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
    if (!userStore.userInfo && canRetryUserInfo()) {
      try {
        await userStore.fetchUserInfo();
        markUserInfoFetched();
        userInfoFailedAt = 0;
        await usePermissionStoreHook().refreshMenus();
      } catch {
        // 反查失败一律进冷却：服务端不可用时，每次导航都重试会把 /auth/user 刷成风暴
        userInfoFailedAt = Date.now();
      }
    } else if (userStore.userInfo && isUserInfoStale() && canRetryUserInfo()) {
      // 后端权限缓存 2h、只在登录 / `/auth/user` 时刷新：挂机久了按钮会误报 1003，
      // 这里按 30min 静默重拉一次，失败不拦导航（真正的失效由 1002 / 1003 收尾）
      try {
        await userStore.fetchUserInfo();
        markUserInfoFetched();
        await usePermissionStoreHook().refreshMenus();
      } catch {
        userInfoFailedAt = Date.now();
      }
    }

    /**
     * 身份没确认下来（反查失败 / 冷却窗口内）：停在登录页。
     * 这里绝不能再用 `next({ path: '/login', query: { redirect: to.fullPath } })` 兜——
     * 目标本身是 /login 时会把 redirect 一层层套进 query，守卫自己重定向自己，
     * 每轮再发一次 /auth/user，而且是微任务驱动，定时器都轮不到执行，页面直接卡死。
     */
    if (!userStore.userInfo) {
      if (to.path === '/login') {
        next();
        return;
      }
      next(loginRedirectOf(to));
      return;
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
