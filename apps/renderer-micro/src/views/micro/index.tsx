import { computed, defineComponent, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { RendererRoot } from '@free-code/renderer';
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

    async function load(pageId: string | undefined): Promise<void> {
      const currentLoad = ++loadId;
      state.value = { status: 'loading' };
      let runtime: PageRuntime | null = null;
      try {
        runtime = await loadPageRuntime({
          page: micro.page,
          pageId,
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
        const text =
          runtime?.publishedErrorCode === 1003 ? '登录状态已失效，无法查看该环境的内容' : '页面数据未提供或加载失败';
        state.value = { status: 'notice', text };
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
      () => route.params.pageId,
      (routePageId) => {
        const pageId = readRoutePageId(routePageId) || micro.pageId;
        if (!pageId && !micro.page) {
          state.value = { status: 'notice', text: '缺少页面 ID：请通过 /<pageId>/ 访问' };
          return;
        }
        void load(pageId);
      },
      { immediate: true },
    );

    return () => {
      const current = state.value;
      if (current.status === 'loading') return <div style={noticeStyle}>加载中…</div>;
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
