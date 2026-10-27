import type { ComponentConfigItem, PageSchema, StyleSet, SystemSettings } from '@free-code/types';
import { useComponentStore, usePageStore, type ModuleContext } from '@free-code/store';
import { getDemoPageApi, getPageBootstrapApi, getSettingsApi, primeSettings } from '@/api';
import { ensureStyleSetCatalog, primeStyleSetCatalog } from '@/composables/useStyleSetCatalog';

/**
 * 编辑器进入时的启动数据。
 *
 * 有 pageId 时走后端聚合接口 `GET /pages/bootstrap`（页面 / 归属模块 / 样式集 /
 * 组件配置 / 系统设置一次返回）；没有 pageId 或聚合接口失败时回落到 `/demo` 兜底，
 * 与改造前「页面加载失败用演示数据」的行为一致。
 */
export interface EditorBootstrap {
  page: PageSchema;
  /** `page` 来自工作副本还是 `/demo` 兜底 —— 视图据此决定要不要提示「使用演示数据」 */
  source: 'page' | 'demo';
  moduleId: string | null;
  module: ModuleContext | null;
  /**
   * 聚合接口带回的非页面资源，供 `applyEditorBootstrap` 播种。
   * 演示兜底路径为 `null`：那条路仍由各自的预热 / 懒加载请求取数。
   */
  aggregate: {
    styleSets: StyleSet[];
    componentConfigs: ComponentConfigItem[];
    settings: SystemSettings | null;
  } | null;
}

/** 页面 → 归属模块 id：统一收成 string（后端 Long 可能给 number） */
function toModuleId(page: PageSchema): string | null {
  return page.moduleId ? String(page.moduleId) : null;
}

/**
 * 聚合接口路径。
 *
 * 业务失败（页面不存在 / 未登录等）由 `requestClient` 抛错并提示，这里返回 null 交给
 * 调用方回落演示页 —— 与改造前 `getPageApi` 失败的处理一致。
 */
async function loadPageBootstrap(pageId: string): Promise<EditorBootstrap | null> {
  try {
    const payload = await getPageBootstrapApi(pageId);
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

/**
 * 演示兜底：没有 pageId，或聚合接口失败。
 *
 * 组件配置 / 系统设置只影响面板展示，先发起预热、不等结果（失败也不影响画布）；
 * 演示页若带 moduleId，模块上下文与样式集目录照旧并行取。
 */
async function loadDemoBootstrap(): Promise<EditorBootstrap | null> {
  void useComponentStore().fetchConfigs();
  void getSettingsApi().catch(() => undefined);

  let demo: PageSchema | null = null;
  try {
    demo = await getDemoPageApi();
  } catch {
    // 传输层错误已由 errorMessageResponseInterceptor 提示，这里保持空画布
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
 * 纯取数，不写 store。
 *
 * 有 pageId 时只发一条聚合请求；失败才回落到 `/demo`（与改造前一致，不保留多请求兜底 ——
 * 聚合接口里的非页面资源本身由后端降级）。
 */
export async function loadEditorBootstrap(pageId?: string): Promise<EditorBootstrap | null> {
  if (pageId) {
    const payload = await loadPageBootstrap(pageId);
    if (payload) return payload;
  }
  return loadDemoBootstrap();
}

/**
 * 聚合里的样式集目录能否直接当缓存用。
 *
 * 后端约定「模块有样式集却取不到」时降级成 `[]` —— 这种空数组不能播种，否则
 * `setPageData` 触发的 watcher 会命中已解析的缓存，整个会话都没有主题。
 * 模块本身没有关联样式集（或页面没有模块）时播不播种都一样（不会再用到目录），
 * 但播种可以省掉一次 request，所以按「id 数非空就必须有内容」判断。
 */
function canPrimeStyleSetCatalog(
  aggregate: EditorBootstrap['aggregate'],
  moduleId: string | null,
  module: ModuleContext | null,
): boolean {
  if (!aggregate) return false;
  // 页面没有归属模块：目录用不上，播种与否都不影响结果
  if (!moduleId) return true;
  // 页面声明了模块却拿不到模块详情（后端降级 / 模块被删）：不知道有哪些样式集，交给 watcher 现取
  if (!module) return false;
  const styleSetIds = module.styleSetIds;
  if (!Array.isArray(styleSetIds) || styleSetIds.length === 0) return true;
  return aggregate.styleSets.length > 0;
}

/**
 * 唯一写 store 的地方，顺序固定：
 *
 * 1. 播种聚合数据 —— 样式集目录必须在 `setPageData` 之前就位（后者翻转 `moduleId`，
 *    会触发 `useStyleSetCatalog` 的 watcher；没播种那里会再打一条 `/styleSets/list`）；
 * 2. 模块上下文（envs / L1 / 名称 / 样式集 id）先于 `setPageData` —— 后者排的自动加载队列
 *    （挂载后按页面接口顺序串行发请求）用的就是这份模块配置，晚一步这批请求就拿不到。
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
}

export async function bootstrapEditor(pageId?: string): Promise<EditorBootstrap | null> {
  const payload = await loadEditorBootstrap(pageId);
  if (payload) applyEditorBootstrap(payload);
  return payload;
}
