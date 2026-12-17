import { computed, defineComponent, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { PageLoadingState, RendererRoot } from '@free-code/renderer';
import { loadPageRuntime, type PageRuntime } from '@free-code/renderer/runtime';
import { darkTokens, lightTokens } from '@free-code/ui/src/Themes/varConfig';
import { isMicroAppEnabled, pickStyleSetIdForMode, resolveMicroAppThemeMode, type PageSchema } from '@free-code/types';
import { useMicroProps } from '@/composables/useMicroProps';
import { resolveMicroEnv } from '@/composables/microEnv';
import { useGlobalTheme } from '@/composables/microTheme';

type ViewState =
  | { status: 'loading' }
  | { status: 'notice'; text: string }
  | { status: 'ready'; runtime: PageRuntime & { page: PageSchema } };

const noticeStyle = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  minHeight: '160px',
  padding: '16px',
  fontSize: '13px',
  color: 'var(--foreground-secondary, #909399)',
} as const;

function readRoutePageId(value: unknown): string | undefined {
  if (Array.isArray(value)) return value[0] || undefined;
  return typeof value === 'string' && value ? value : undefined;
}

/**
 * 失败提示：路径定位失败不能只说「加载失败」。
 *
 * 码值对应 `docs/后端配合清单-页面路径访问.md` 第 4.3 节；后端未上线时这里是"路径找不到"。
 */
function resolveFailureText(code: number | undefined, locator?: { moduleSlug: string; path: string }): string {
  if (code === 1003) return '登录状态已失效，无法查看该环境的内容';
  if (!locator) return '页面数据未提供或加载失败';
  if (code === 1404) return `模块「${locator.moduleSlug}」未注册`;
  if (code === 1405) {
    return `模块「${locator.moduleSlug}」下没有路径「${locator.path}」对应的页面。如果是历史链接，可用 /<pageId> 访问。`;
  }
  // 后端还没支持按路径查询时也会走到这里：明确告知而不是含糊的「加载失败」
  return `按路径取页面失败（${locator.moduleSlug}/${locator.path}）${code ? `，错误码 ${code}` : ''}`;
}

/** 路径定位：`/<moduleSlug>/<pagePath>`；缺任一段都不算，交给 pageId 分支 */
function readRouteLocator(moduleSlug: unknown, pagePath: unknown): { moduleSlug: string; path: string } | undefined {
  const slug = readRoutePageId(moduleSlug);
  // 可重复参数（`(.*)*`）会给出数组，逐段拼回；单值形式也照常处理
  const path = Array.isArray(pagePath) ? pagePath.filter(Boolean).join('/') : readRoutePageId(pagePath);
  if (!slug || !path) return undefined;
  // 规范化：去首尾斜杠、合并连续斜杠（与后端 path_norm 同一套规则）
  const normalized = path.replace(/\/{2,}/g, '/').replace(/^\/+|\/+$/g, '');
  if (!normalized) return undefined;
  return { moduleSlug: slug, path: normalized };
}

export default defineComponent({
  name: 'MicroPageView',
  setup() {
    const route = useRoute();
    const micro = useMicroProps();
    /**
     * 父应用主题：页面配了 `microApp.themeMode` 时仍以页面为准（那是这个页面的显式意图），
     * 没配才跟随父应用；都没有则回落到 `props.mode` 的亮色默认。
     */
    const parentTheme = useGlobalTheme();
    const state = ref<ViewState>({ status: 'loading' });
    let loadId = 0;

    // 只认父应用注册时写的 `props.env`；缺失 / 非法按 dev（见 resolveMicroEnv）
    const pageEnv = computed(() => resolveMicroEnv(micro.env));

    async function load(pageId: string | undefined, locator?: { moduleSlug: string; path: string }): Promise<void> {
      const currentLoad = ++loadId;
      state.value = { status: 'loading' };
      let runtime: PageRuntime | null = null;
      try {
        runtime = await loadPageRuntime({
          page: micro.page,
          pageId,
          moduleSlug: locator?.moduleSlug,
          pagePath: locator?.path,
          pageEnv: pageEnv.value,
          module: micro.module,
          styleSets: micro.styleSets,
          pageStyleSetIds: micro.styleSetIds,
          fallbackToDemo: false,
        });
      } catch (error) {
        console.error('[micro] 页面数据加载失败', error);
      }
      if (currentLoad !== loadId) return;

      const page = runtime?.page;
      if (!runtime || !page) {
        state.value = { status: 'notice', text: resolveFailureText(runtime?.publishedErrorCode, locator) };
        return;
      }
      if (!isMicroAppEnabled(page.config)) {
        state.value = { status: 'notice', text: '该页面未开启子应用服务' };
        return;
      }
      state.value = { status: 'ready', runtime: { ...runtime, page } };
    }

    // 只跟 pageId：props 不是响应式对象，父应用换 env 走 `update()` → 整体重挂（见 main.ts），
    // 往依赖里塞 pageEnv 是死代码，会让人误以为它能在原地触发。
    watch(
      () => [route.params.pageId, route.params.moduleSlug, route.params.pagePath],
      ([routePageId, moduleSlug, pagePath]) => {
        const locator = readRouteLocator(moduleSlug, pagePath);
        const pageId = readRoutePageId(routePageId) || (locator ? undefined : micro.pageId);
        if (!pageId && !locator && !micro.page) {
          state.value = {
            status: 'notice',
            text: '缺少页面标识：请通过 /<pageId> 或 /<模块>/<页面路径> 访问',
          };
          return;
        }
        void load(pageId, locator);
      },
      { immediate: true },
    );

    return () => {
      const current = state.value;
      if (current.status === 'loading') {
        return <PageLoadingState mode={parentTheme.value ?? micro.mode} tokens={micro.baseTokens} />;
      }
      if (current.status === 'notice') return <div style={noticeStyle}>{current.text}</div>;

      const { page, module, styleSets, pageStyleSetIds } = current.runtime;
      const mode = resolveMicroAppThemeMode(page.config, parentTheme.value ?? micro.mode);
      const styleSetId = pickStyleSetIdForMode(styleSets, pageStyleSetIds, mode);
      const baseTokens = micro.baseTokens ?? (mode === 'dark' ? darkTokens : lightTokens);

      return (
        <RendererRoot
          elements={page.elements}
          elementsMap={page.elementsMap}
          overlays={page.overlays || []}
          apis={page.apis}
          variables={page.variables}
          dicts={page.dicts}
          config={page.config}
          module={module}
          styleSets={styleSets}
          styleSetIds={styleSetId ? [styleSetId] : []}
          mode={mode}
          baseTokens={baseTokens}
          applyThemeToRoot={false}
          effectsEnabled={micro.effectsEnabled !== false}
          pageId={page.pageId || readRoutePageId(route.params.pageId) || micro.pageId}
          pageEnv={pageEnv.value}
        />
      );
    };
  },
});
