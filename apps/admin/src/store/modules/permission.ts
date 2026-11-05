import { defineStore } from "pinia";
import type { MenuItem } from "@free-code/types";
import { getMenuListApi } from "@/api";
import {
  type cacheType,
  store,
  ascending,
  getKeyList,
  filterTree,
  constantMenus,
  filterNoPermissionTree,
  formatFlatteningRoutes
} from "../utils";
import { useMultiTagsStoreHook } from "./multiTags";

/**
 * 菜单记录的路由路径不带 `/admin` 前缀，大小写也不受控（如 `/assets/dataSources`），
 * 归一后再与路由 path 比对；比对不上说明这条记录没有对应页面。
 */
function normalizeMenuPath(path?: string | null): string {
  if (!path) return "";
  return path
    .trim()
    .replace(/^\/admin(?=\/|$)/i, "")
    .replace(/\/+$/, "")
    .toLowerCase();
}

/**
 * 用菜单管理里的记录覆盖侧边栏：显示名称、图标、同级排序、可见性。
 * 结构仍以路由为准 —— 菜单记录只有 path，没有组件，无法凭空生成页面；
 * 没有对应记录的静态路由保持原样。
 */
function withMenuRecords(routes: any[], records: MenuItem[]): any[] {
  const recordByPath = new Map<string, MenuItem>();
  for (const record of records) {
    const key = normalizeMenuPath(record.path);
    // 按钮只是权限点，不参与菜单
    if (key && record.type !== "button" && !recordByPath.has(key)) {
      recordByPath.set(key, record);
    }
  }

  const visit = (nodes: any[]): any[] => {
    const result: any[] = [];
    for (const node of nodes) {
      const record = recordByPath.get(normalizeMenuPath(node.path));
      if (record && !record.visible) continue;
      const children = node.children?.length ? visit(node.children) : node.children;
      // 目录下所有子项都被隐藏时，目录本身也不显示
      if (node.children?.length && !children?.length) continue;
      result.push({
        ...node,
        meta: record
          ? {
              ...node.meta,
              title: record.label || node.meta?.title,
              icon: record.icon || node.meta?.icon,
              rank: record.sort
            }
          : node.meta,
        children
      });
    }
    return result.sort(
      (left, right) => (left.meta?.rank ?? 0) - (right.meta?.rank ?? 0)
    );
  };
  return visit(routes);
}

export const usePermissionStore = defineStore("pure-permission", {
  state: () => ({
    // 静态路由生成的菜单
    constantMenus,
    // 菜单管理里的记录（扁平，供侧边栏覆盖名称/图标/排序/可见性）
    menuRecords: [] as MenuItem[],
    // 整体路由生成的菜单（静态、动态）
    wholeMenus: [],
    // 整体路由（一维数组格式）
    flatteningRoutes: [],
    // 缓存页面keepAlive
    cachePageList: []
  }),
  actions: {
    /** 组装整体路由生成的菜单 */
    handleWholeMenus(routes: any[]) {
      const routesTree = filterNoPermissionTree(
        filterTree(ascending(this.constantMenus.concat(routes)))
      );
      this.wholeMenus = withMenuRecords(routesTree, this.menuRecords);
      this.flatteningRoutes = formatFlatteningRoutes(
        this.constantMenus.concat(routes) as any
      );
    },
    /**
     * 拉取菜单记录并重建侧边栏。取数失败时沿用上一次结果（首次失败即退化为纯路由菜单），
     * 编辑菜单后也调这里让左侧菜单立即跟上。
     */
    async refreshMenus(routes: any[] = []) {
      try {
        this.menuRecords = await getMenuListApi();
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      }
      this.handleWholeMenus(routes);
    },
    /** 菜单页已拿到最新列表时复用，避免重复请求 */
    setMenuRecords(records: MenuItem[]) {
      this.menuRecords = records;
      this.handleWholeMenus([]);
    },
    /** 监听缓存页面是否存在于标签页，不存在则删除 */
    clearCache() {
      let cacheLength = this.cachePageList.length;
      const nameList = getKeyList(useMultiTagsStoreHook().multiTags, "name");
      while (cacheLength > 0) {
        nameList.findIndex(name => name === this.cachePageList[cacheLength - 1]) ===
          -1 &&
          this.cachePageList.splice(
            this.cachePageList.indexOf(this.cachePageList[cacheLength - 1]),
            1
          );
        cacheLength--;
      }
    },
    cacheOperate({ mode, name }: cacheType) {
      const delIndex = this.cachePageList.findIndex(cachedName => cachedName === name);
      switch (mode) {
        case "refresh":
          this.cachePageList = this.cachePageList.filter(cachedName => cachedName !== name);
          this.clearCache();
          break;
        case "add":
          this.cachePageList.push(name);
          break;
        case "delete":
          delIndex !== -1 && this.cachePageList.splice(delIndex, 1);
          this.clearCache();
          break;
      }
    },
    /** 清空缓存页面 */
    clearAllCachePage() {
      this.wholeMenus = [];
      this.cachePageList = [];
    }
  }
});

export function usePermissionStoreHook() {
  return usePermissionStore(store);
}
