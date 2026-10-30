import { isProxy, toRaw } from 'vue';
import { type RouteComponent, type RouteRecordRaw } from 'vue-router';
import { cloneDeep, intersection, isAllEmpty } from '@pureadmin/utils';
import { buildHierarchyTree } from '@/utils/tree';
import { store } from '@/store';
import { useUserStore } from '@free-code/store';

function handRank(routeInfo: any) {
  const { name, path, parentId, meta } = routeInfo;
  return isAllEmpty(parentId)
    ? isAllEmpty(meta?.rank) || (meta?.rank === 0 && name !== 'Home' && path !== '/')
      ? true
      : false
    : false;
}

function ascending(arr: any[]) {
  arr.forEach((v, index) => {
    // 当rank不存在时，根据顺序自动创建，首页路由永远在第一位
    if (handRank(v)) v.meta.rank = index + 2;
  });
  return arr.sort((a: { meta: { rank: number } }, b: { meta: { rank: number } }) => {
    return a?.meta.rank - b?.meta.rank;
  });
}

function filterTree(data: RouteComponent[]) {
  const newTree = cloneDeep(data).filter((v: { meta: { showLink: boolean } }) => v.meta?.showLink !== false);
  newTree.forEach((v: { children }) => v.children && (v.children = filterTree(v.children)));
  return newTree;
}

/** 过滤children长度为0的目录：目录本身没有 roles 权限，但只要有一个子菜单可见就显示该目录 */
function filterChildrenTree(data: RouteComponent[]) {
  const newTree = cloneDeep(data).filter((v: any) => v?.children?.length !== 0);
  newTree.forEach((v: { children }) => v.children && (v.children = filterTree(v.children)));
  return newTree;
}

function isOneOfArray(a: Array<string>, b: Array<string>) {
  return Array.isArray(a) && Array.isArray(b) ? intersection(a, b).length > 0 : true;
}

/**
 * 过滤当前登录用户无权限的菜单（按路由 `meta.menuCode` 判定，委托 `useUserStore.hasPermission`，支持 `*` 与点分前缀）；
 * 未配 `menuCode` 的路由（布局壳等）不过滤。
 */
function filterNoPermissionTree(data: RouteComponent[]) {
  const userStore = useUserStore(store);
  const newTree = cloneDeep(data).filter((v: any) => {
    const code = v?.meta?.menuCode;
    return code ? userStore.hasPermission(code) : true;
  });
  newTree.forEach((v: any) => v.children && (v.children = filterNoPermissionTree(v.children)));
  return filterChildrenTree(newTree);
}

function getParentPaths(value: string, routes: RouteRecordRaw[], key = 'path') {
  function dfs(routes: RouteRecordRaw[], value: string, parents: string[]) {
    for (let i = 0; i < routes.length; i++) {
      const item = routes[i];
      if (item[key] === value) return parents;
      if (!item.children || !item.children.length) continue;
      parents.push(item.path);

      if (dfs(item.children, value, parents).length) return parents;
      parents.pop();
    }
    return [];
  }

  return dfs(routes, value, []);
}

function findRouteByPath(path: string, routes: RouteRecordRaw[]) {
  let res = routes.find((item: { path: string }) => item.path == path);
  if (res) {
    return isProxy(res) ? toRaw(res) : res;
  } else {
    for (let i = 0; i < routes.length; i++) {
      if (routes[i].children instanceof Array && routes[i].children.length > 0) {
        res = findRouteByPath(path, routes[i].children);
        if (res) {
          return isProxy(res) ? toRaw(res) : res;
        }
      }
    }
    return null;
  }
}

function formatFlatteningRoutes(routesList: RouteRecordRaw[]) {
  if (routesList.length === 0) return routesList;
  let hierarchyList = buildHierarchyTree(routesList);
  for (let i = 0; i < hierarchyList.length; i++) {
    if (hierarchyList[i].children) {
      hierarchyList = hierarchyList.slice(0, i + 1).concat(hierarchyList[i].children, hierarchyList.slice(i + 1));
    }
  }
  return hierarchyList;
}

/**
 * 一维数组处理成多级嵌套数组：三级及以上全部拍成二级，因为 keep-alive 只支持到二级缓存。
 * https://github.com/pure-admin/vue-pure-admin/issues/67
 */
function formatTwoStageRoutes(routesList: RouteRecordRaw[]) {
  if (routesList.length === 0) return routesList;
  const newRoutesList: RouteRecordRaw[] = [];
  routesList.forEach((v: RouteRecordRaw) => {
    if (v.path === '/') {
      newRoutesList.push({
        component: v.component,
        name: v.name,
        path: v.path,
        redirect: v.redirect,
        meta: v.meta,
        children: [],
      });
    } else {
      newRoutesList[0]?.children.push({ ...v });
    }
  });
  return newRoutesList;
}

export {
  ascending,
  filterTree,
  isOneOfArray,
  getParentPaths,
  findRouteByPath,
  formatTwoStageRoutes,
  formatFlatteningRoutes,
  filterNoPermissionTree,
};
