import type { ComponentConfigItem, PageSchema, StyleSet, SystemSettings } from '@free-code/types';
import { useComponentStore, usePageStore, type ModuleContext } from '@free-code/store';
import { getDemoPageApi, getSettingsApi, primeSettings } from '@/api';
import { ensureStyleSetCatalog, primeStyleSetCatalog } from '@/composables/useStyleSetCatalog';
import { takePageBootstrap } from './editorBootstrapPrefetch';
import { markPageClean } from './pageDirty';
import { resetAdoptionTracking } from '@/ai/agent/adoptionReporter';

/** 编辑器启动数据：有 pageId 走聚合接口，失败或无 pageId 回落 `/demo`。 */
export interface EditorBootstrap {
  page: PageSchema;
  /** `page` 来自工作副本还是 `/demo` 兜底 */
  source: 'page' | 'demo';
  moduleId: string | null;
  module: ModuleContext | null;
  /** 聚合带回的非页面资源；演示兜底路径为 `null`（各自预热/懒加载取数） */
  aggregate: {
    styleSets: StyleSet[];
    componentConfigs: ComponentConfigItem[];
    settings: SystemSettings | null;
  } | null;
}

/** 统一收成 string（后端 Long 可能给 number） */
function toModuleId(page: PageSchema): string | null {
  return page.moduleId ? String(page.moduleId) : null;
}

/** 业务失败由 `requestClient` 抛错并提示，这里返回 null 交给调用方回落演示页。 */
async function loadPageBootstrap(pageId: string): Promise<EditorBootstrap | null> {
  try {
    const payload = await takePageBootstrap(pageId);
    if (!payload) return null;
    return {
      page: payload.page,
      source: 'page',
      moduleId: toModuleId(payload.page),
      module: payload.module,
      aggregate: {
        styleSets: payload.styleSets,
        componentConfigs: payload.componentConfigs,
        settings: payload.settings,
      },
    };
  } catch {
    return null;
  }
}

/** 演示兜底：设置只预热不等待，模块上下文与样式集并行取。 */
async function loadDemoBootstrap(): Promise<EditorBootstrap | null> {
  void getSettingsApi().catch(() => undefined);

  let demo: PageSchema | null = null;
  try {
    demo = await getDemoPageApi();
  } catch {
    // 错误已由拦截器提示，这里保持空画布
  }
  if (!demo) return null;

  const moduleId = toModuleId(demo);
  const [module] = await Promise.all([
    moduleId ? usePageStore().fetchModuleContext(moduleId) : Promise.resolve(null),
    moduleId ? ensureStyleSetCatalog().catch(() => []) : Promise.resolve([]),
  ]);
  return { page: demo, source: 'demo', moduleId, module, aggregate: null };
}

/**
 * 纯取数不写 store；有 pageId 只发聚合请求，失败才回落 `/demo`。
 * 入口的 `prefetchPageBootstrap` 会先发起同一个请求，这里复用它。
 */
export async function loadEditorBootstrap(pageId?: string): Promise<EditorBootstrap | null> {
  if (pageId) {
    const payload = await loadPageBootstrap(pageId);
    if (payload) return payload;
  }
  return loadDemoBootstrap();
}

/**
 * 空样式集数组不能播种：模块有样式集却取不到时后端降级成 `[]`，播种会让 watcher 命中缓存、整个会话没主题。
 */
function canPrimeStyleSetCatalog(
  aggregate: EditorBootstrap['aggregate'],
  moduleId: string | null,
  module: ModuleContext | null,
): boolean {
  if (!aggregate) return false;
  // 无归属模块：目录用不上，播种与否都一样
  if (!moduleId) return true;
  // 有模块 id 却无详情（降级/已删）：交给 watcher 现取
  if (!module) return false;
  const styleSetIds = module.styleSetIds;
  if (!Array.isArray(styleSetIds) || styleSetIds.length === 0) return true;
  return aggregate.styleSets.length > 0;
}

/**
 * 唯一写 store 的地方，顺序固定：样式集目录 → 模块上下文 → `setPageData`。
 */
export function applyEditorBootstrap(payload: EditorBootstrap) {
  if (payload.aggregate) {
    if (canPrimeStyleSetCatalog(payload.aggregate, payload.moduleId, payload.module)) {
      primeStyleSetCatalog(payload.aggregate.styleSets);
    }
    useComponentStore().setConfigs(payload.aggregate.componentConfigs);
    primeSettings(payload.aggregate.settings);
  }
  const pageStore = usePageStore();
  if (payload.moduleId && payload.module) pageStore.setModuleContext(payload.moduleId, payload.module);
  pageStore.setPageData(payload.page);
  // 基线必须在 setPageData 之后取：之前的状态是空画布，拿来比会永远「有改动」
  markPageClean();
}

export async function bootstrapEditor(pageId?: string): Promise<EditorBootstrap | null> {
  /*
   * 画布马上要被服务端版本覆盖，之前「应用到画布」的待上报记录已失去意义：
   * 保留它会让「重开同一页面后保存」被误判成 edited（画布与当时的快照必然不同）。
   */
  resetAdoptionTracking();
  const payload = await loadEditorBootstrap(pageId);
  if (payload) applyEditorBootstrap(payload);
  return payload;
}
