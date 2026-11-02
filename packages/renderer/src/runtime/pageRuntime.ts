import type { ModuleItem, PageSchema, StyleSet } from '@free-code/types';
import { collectElementStyleSetIds, resolvePageStyleSetIds, uniqueStyleSetIds } from '@free-code/types';
import { getDemoPageApi, getModuleApi, getPageApi, getStyleSetsApi, trackVisitApi } from './api';

export interface LoadPageRuntimeOptions {
  /** 按 id 取页面；与 page 同时传时 page 优先 */
  pageId?: string;
  /** 只覆盖主题归属模块（对应演示页的 query.moduleId）；请求上下文仍用页面归属模块 */
  themeModuleId?: string;
  page?: PageSchema | null;
  module?: ModuleItem | null;
  styleSets?: StyleSet[];
  /** 覆盖页面级样式集 id；不传则用 page.styleSetIds，再退回模块样式集 */
  pageStyleSetIds?: string[];
  /** 页面取不到时回落到演示页；子应用模式传 false */
  fallbackToDemo?: boolean;
  trackVisit?: boolean;
}

export interface PageRuntime {
  page: PageSchema | null;
  module: ModuleItem | null;
  styleSets: StyleSet[];
  /** 页面级有效样式集 id（未按模式过滤）；元素级样式集只进 catalog */
  pageStyleSetIds: string[];
}

/**
 * 页面运行时数据的唯一加载入口：页面 → 模块（必须在渲染前拿到）→ 样式集。
 * 演示站点与乾坤子应用共用，避免两套顺序各写一遍。
 */
export async function loadPageRuntime(options: LoadPageRuntimeOptions = {}): Promise<PageRuntime> {
  let page = options.page ?? null;

  if (!page && options.pageId) {
    // 外部集成时请求失败不能让子应用白屏：这里只兜住，提示由请求拦截器负责
    try {
      page = await getPageApi(options.pageId);
      if (page && options.trackVisit) trackVisitApi().catch(() => undefined);
    } catch {
      // 走回落分支
    }
  }
  if (!page && options.fallbackToDemo) {
    try {
      page = await getDemoPageApi();
    } catch {
      page = null;
    }
  }

  // 模块详情必须早于渲染：自动加载队列发首屏请求时读的就是这里写进 store 的 envs / L1
  const contextModuleId = page?.moduleId ? String(page.moduleId) : options.themeModuleId;
  let module = options.module ?? null;
  if (!module && contextModuleId) {
    try {
      module = await getModuleApi(contextModuleId);
    } catch {
      module = null;
    }
  }

  const themeModuleId = options.themeModuleId || (page?.moduleId ? String(page.moduleId) : undefined);
  let themeModule = module;
  if (themeModuleId && String(module?.id ?? '') !== String(themeModuleId)) {
    themeModule = await getModuleApi(String(themeModuleId)).catch(() => null);
  }

  const pageStyleSetIds = resolvePageStyleSetIds(
    options.pageStyleSetIds ?? page?.styleSetIds,
    themeModule?.styleSetIds || module?.styleSetIds || [],
  );

  let styleSets = options.styleSets;
  if (!styleSets) {
    styleSets = [];
    if (themeModule) {
      const elementStyleSetIds = collectElementStyleSetIds(page?.elementsMap);
      const allIds = uniqueStyleSetIds([...pageStyleSetIds, ...elementStyleSetIds]);
      if (allIds.length) {
        try {
          styleSets = await getStyleSetsApi(allIds);
        } catch {
          styleSets = [];
        }
      }
    }
  }

  return { page, module, styleSets, pageStyleSetIds };
}
