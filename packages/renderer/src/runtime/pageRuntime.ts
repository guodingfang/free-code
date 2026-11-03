import type { ModuleItem, PageSchema, PreviewEnv, StyleSet } from '@free-code/types';
import { collectElementStyleSetIds, resolvePageStyleSetIds, uniqueStyleSetIds } from '@free-code/types';
import { getAccessToken } from '@free-code/utils';
import { toModuleEnvs } from './api/normalize';
import { getDemoPageApi, getModuleApi, getPublishedPageApi, getStyleSetsApi, trackVisitApi } from './api';

export interface LoadPageRuntimeOptions {
  pageId?: string;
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

function readBusinessCode(error: unknown): number | undefined {
  const raw = (error as { response?: { data?: { code?: unknown } } } | null | undefined)?.response?.data?.code;
  const code = typeof raw === 'number' ? raw : Number(raw);
  return Number.isFinite(code) ? code : undefined;
}

export async function loadPageRuntime(options: LoadPageRuntimeOptions = {}): Promise<PageRuntime> {
  let page = options.page ?? null;
  let loadedFromPublished = false;
  let publishedModule: ModuleItem | null = null;
  let publishedStyleSets: StyleSet[] | null = null;
  let publishedErrorCode: number | undefined;

  if (!page && options.pageId) {
    try {
      const published = await getPublishedPageApi(options.pageId, options.pageEnv);
      if (published) {
        page = published.page;
        loadedFromPublished = true;
        publishedModule = published.module;
        publishedStyleSets = published.styleSets;
      }
    } catch (error) {
      publishedErrorCode = readBusinessCode(error);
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

  return { page, module, styleSets, pageStyleSetIds, publishedErrorCode };
}
