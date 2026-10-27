import { useTimeoutFn } from '@vueuse/core';
import { router } from '@/router';
import { type menuType } from '@/layout/types';
import { useMultiTagsStoreHook } from '@/store/modules/multiTags';
import { usePermissionStoreHook } from '@/store/modules/permission';

/** 追加全屏404（页面不存在）兜底路由，避免刷新动态路由页面时误跳转到404页面 */
function addPathMatch() {
  if (!router.hasRoute('pathMatch')) {
    router.addRoute({
      path: '/:pathMatch(.*)*',
      name: 'PageNotFound',
      component: () => import('@/views/error/404'),
      meta: {
        title: '404',
        showLink: false,
      },
    });
  }
}

/** 处理缓存路由（添加、删除、刷新） */
function handleAliveRoute({ name }: ToRouteType, mode?: string) {
  switch (mode) {
    case 'add':
      usePermissionStoreHook().cacheOperate({
        mode: 'add',
        name,
      });
      break;
    case 'delete':
      usePermissionStoreHook().cacheOperate({
        mode: 'delete',
        name,
      });
      break;
    case 'refresh':
      usePermissionStoreHook().cacheOperate({
        mode: 'refresh',
        name,
      });
      break;
    default:
      usePermissionStoreHook().cacheOperate({
        mode: 'delete',
        name,
      });
      useTimeoutFn(() => {
        usePermissionStoreHook().cacheOperate({
          mode: 'add',
          name,
        });
      }, 100);
  }
}

function handleTopMenu(route) {
  if (route?.children && route.children.length > 1) {
    if (route.redirect) {
      return route.children.filter((cur) => cur.path === route.redirect)[0];
    } else {
      return route.children[0];
    }
  } else {
    return route;
  }
}

/** 获取所有菜单中的第一个菜单（顶级菜单） */
function getTopMenu(tag = false): menuType {
  const topMenu = handleTopMenu(usePermissionStoreHook().wholeMenus[0]?.children[0]);
  tag && useMultiTagsStoreHook().handleTags('push', topMenu);
  return topMenu;
}

export { addPathMatch, handleAliveRoute, getTopMenu };
