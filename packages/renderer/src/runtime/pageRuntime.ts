import type { ModuleItem, PageSchema, PreviewEnv, StyleSet } from '@free-code/types';
import { collectElementStyleSetIds, resolvePageStyleSetIds, uniqueStyleSetIds } from '@free-code/types';
import { getAccessToken, getPageApiBaseURL, resolveMaterialAssetUrls } from '@free-code/utils';
import { toModuleEnvs } from './api/normalize';
import { getDemoPageApi, getModuleApi, getPublishedPageApi, getStyleSetsApi, trackVisitApi } from './api';

export interface LoadPageRuntimeOptions {
  pageId?: string;
  /** 按「模块 slug + 页面路径」定位（与 pageId 二选一）；见 docs/后端配合清单-页面路径访问.md */
  moduleSlug?: string;
  pagePath?: string;
  pageEnv?: PreviewEnv;
  themeModuleId?: string;
  page?: PageSchema | null;
  module?: ModuleItem | null;
  styleSets?: StyleSet[];
  pageStyleSetIds?: string[];
  fallbackToDemo?: boolean;
  trackVisit?: boolean;
}

export interface PageRuntime {
  page: PageSchema | null;
  module: ModuleItem | null;
  styleSets: StyleSet[];
  pageStyleSetIds: string[];
  publishedErrorCode?: number;
}

/**
 * 这些组件的 chunk 自带大依赖（echarts / vxe / qiankun）。
 * 它们的预加载只做后台预热，不能让首屏渲染等它们：页面外壳与表单先画出来，
 * 数据请求同时发出，重 chunk 到达后再挂载图表 / 表格。
 */
const DEFERRED_PRELOAD_TYPES: ReadonlySet<string> = new Set([
  'TablePro',
  'ChartPro',
  'PieChart',
  'LineChart',
  'ColumnChart',
  'BarChart',
  'TinyLine',
  'TinyColumn',
  'Progress',
  'RingProgress',
  'MapChart',
  'IFrame',
  'QiankunApp',
]);

function collectTypes(
  elements: any[] | undefined,
  elementsMap: Record<string, any> | undefined,
  types: Set<string>,
): void {
  const walk = (list: any[] | undefined): void => {
    (list || []).forEach((element: any) => {
      if (!element || typeof element !== 'object') return;
      if (typeof element.type === 'string' && element.type) types.add(element.type);
      walk(element.elements);
      (element.slots || []).forEach((slot: any) => walk(slot?.elements));
    });
  };
  walk(elements);
  Object.values(elementsMap || {}).forEach((entry) => {
    if (typeof entry?.type === 'string' && entry.type) types.add(entry.type);
  });
}

/** 收集主页面（不含弹框层）用到的组件 type，弹框打开时才需要 */
export function collectPageComponentTypes(page: PageSchema | null | undefined): string[] {
  if (!page) return [];
  const types = new Set<string>();
  collectTypes(page.elements as any[], page.elementsMap as any, types);
  ((page as any).overlays || []).forEach((overlay: any) => {
    collectTypes(overlay?.elements, overlay?.elementsMap, types);
  });
  return [...types];
}

async function preloadPageComponents(page: PageSchema | null | undefined): Promise<void> {
  if (!page) return;
  const shell = new Set<string>();
  collectTypes(page.elements as any[], page.elementsMap as any, shell);
  const deferred = new Set<string>();
  ((page as any).overlays || []).forEach((overlay: any) => {
    collectTypes(overlay?.elements, overlay?.elementsMap, deferred);
  });
  shell.forEach((type) => {
    if (!DEFERRED_PRELOAD_TYPES.has(type)) return;
    shell.delete(type);
    deferred.add(type);
  });
  if (!shell.size && !deferred.size) return;
  try {
    // 动态导入：本模块也被不渲染组件的取数测试引用，静态引 core 会把 JSX 渲染链拖进 node 测试
    const { preloadComponentTypes } = await import('@free-code/components/core');
    // 重 chunk 立刻开始下载，但不等它：白屏 / 首次 loading 的时长只由外壳 + 表单决定
    if (deferred.size) void preloadComponentTypes([...deferred]);
    await preloadComponentTypes([...shell]);
  } catch (error) {
    console.warn('[renderer] 组件预加载失败，按需加载继续', error);
  }
}

function readBusinessCode(error: unknown): number | undefined {
  const raw = (error as { response?: { data?: { code?: unknown } } } | null | undefined)?.response?.data?.code;
  const code = typeof raw === 'number' ? raw : Number(raw);
  return Number.isFinite(code) ? code : undefined;
}

/** 物料由低代码平台提供，相对地址在当前文档源（业务基座）会打错网关；统一补成平台 API 的绝对地址 */
function resolvePageAssetBaseURL(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  const base = getPageApiBaseURL().trim();
  if (!base) return undefined;
  try {
    return new URL(`${base.replace(/\/+$/, '')}/`, window.location.origin).href.replace(/\/+$/, '');
  } catch {
    return undefined;
  }
}

export async function loadPageRuntime(options: LoadPageRuntimeOptions = {}): Promise<PageRuntime> {
  let page = options.page ?? null;
  let loadedFromPublished = false;
  let publishedModule: ModuleItem | null = null;
  let publishedStyleSets: StyleSet[] | null = null;
  let publishedErrorCode: number | undefined;

  const locator =
    options.moduleSlug && options.pagePath ? { moduleSlug: options.moduleSlug, path: options.pagePath } : undefined;

  if (!page && (options.pageId || locator)) {
    try {
      const published = await getPublishedPageApi(options.pageId, options.pageEnv, locator);
      if (published) {
        page = published.page;
        loadedFromPublished = true;
        publishedModule = published.module;
        publishedStyleSets = published.styleSets;
      }
    } catch (error) {
      publishedErrorCode = readBusinessCode(error);
    }
    if (!page && locator) {
      // 路径定位不到时不能回落演示页：那是「地址写错」，回落到 demo 会掩盖问题
      return { page: null, module: null, styleSets: [], pageStyleSetIds: [], publishedErrorCode };
    }
    if (page && options.trackVisit) trackVisitApi().catch(() => undefined);
  }
  if (!page && options.fallbackToDemo && !options.pageEnv) {
    try {
      page = await getDemoPageApi();
    } catch {
      page = null;
    }
  }
  // 与模块 / 样式集取数并行：外壳与表单 chunk 等齐再挂载（输入框一次出现），图表 / 表格只后台预热
  const componentPreload = preloadPageComponents(page);

  const aggregateCoversModule = loadedFromPublished && !options.themeModuleId;

  const contextModuleId = page?.moduleId ? String(page.moduleId) : options.themeModuleId;
  let module = options.module ?? publishedModule;
  if (!module && contextModuleId && (!aggregateCoversModule || getAccessToken())) {
    try {
      module = await getModuleApi(contextModuleId);
    } catch {
      module = null;
    }
  }
  if (module) module = { ...module, envs: toModuleEnvs(module.envs) };

  const themeModuleId = options.themeModuleId || (page?.moduleId ? String(page.moduleId) : undefined);
  let themeModule = module;
  if (themeModuleId && String(module?.id ?? '') !== String(themeModuleId)) {
    themeModule =
      aggregateCoversModule && !getAccessToken() ? null : await getModuleApi(String(themeModuleId)).catch(() => null);
  }
  if (publishedStyleSets && String(themeModule?.id ?? '') !== String(publishedModule?.id ?? '')) {
    publishedStyleSets = null;
  }

  const pageStyleSetIds = resolvePageStyleSetIds(
    options.pageStyleSetIds ?? page?.styleSetIds,
    themeModule?.styleSetIds || module?.styleSetIds || [],
  );

  let styleSets = options.styleSets ?? publishedStyleSets ?? undefined;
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

  await componentPreload;
  const resolvedPage = page ? resolveMaterialAssetUrls(page, resolvePageAssetBaseURL()) : page;
  return { page: resolvedPage, module, styleSets, pageStyleSetIds, publishedErrorCode };
}

/** 在途 / 刚完成的取数：入口可在 mount 前调用，视图侧复用；保留 60s 避免请求先完成、路由 chunk 后到。 */
const runtimeCache = new Map<string, Promise<PageRuntime>>();
const RUNTIME_CACHE_TTL_MS = 60_000;

/**
 * 预取缓存的键。
 *
 * 必须包含 `moduleSlug` / `pagePath`：只按 pageId 拼键时，按路径访问的请求会与
 * `main.ts` 里那次「无 pageId 的预取」撞同一个槽，视图挂载后命中的是空结果
 * （表现就是「接口有数据、页面却说页面不存在」）。
 */
function runtimeKey(options: LoadPageRuntimeOptions): string {
  return [
    options.pageId ?? '',
    options.moduleSlug ?? '',
    options.pagePath ?? '',
    options.pageEnv ?? '',
    options.themeModuleId ?? '',
    options.fallbackToDemo ? '1' : '0',
  ].join('|');
}

/** 仅供测试：缓存键必须区分定位方式，见 runtimeKey 注释 */
export const __runtimeKeyForTest = runtimeKey;

export function prefetchPageRuntime(options: LoadPageRuntimeOptions = {}): Promise<PageRuntime> {
  const key = runtimeKey(options);
  const cached = runtimeCache.get(key);
  if (cached) return cached;
  const request = loadPageRuntime(options);
  runtimeCache.set(key, request);
  window.setTimeout(() => {
    if (runtimeCache.get(key) === request) runtimeCache.delete(key);
  }, RUNTIME_CACHE_TTL_MS);
  return request;
}

/** 视图侧消费：取走缓存并立即清理，后续挂载重新取数。 */
export function takePageRuntime(options: LoadPageRuntimeOptions = {}): Promise<PageRuntime> {
  const key = runtimeKey(options);
  const request = prefetchPageRuntime(options);
  void request.finally(() => {
    if (runtimeCache.get(key) === request) runtimeCache.delete(key);
  });
  return request;
}
