import { computed, defineComponent, onMounted, ref } from 'vue';
import { css } from '@emotion/css';
import { useRoute } from 'vue-router';
import { PageLoadingState, RendererRoot } from '@free-code/renderer';
import { darkTokens, lightTokens } from '@free-code/ui/src/Themes/tokenCatalog';
import { useTheme } from '@free-code/ui/src/Themes/themeState';
import {
  pickStyleSetIdForMode,
  isPreviewEnv,
  type ModuleItem,
  type PageSchema,
  type PreviewEnv,
  type StyleSet,
} from '@free-code/types';
import { dismissAppLoading } from '@free-code/utils';
import { takePageRuntime } from '@free-code/renderer/runtime';

export default defineComponent({
  setup() {
    const route = useRoute();
    const page = ref<PageSchema | null>(null);
    const pageModule = ref<ModuleItem | null>(null);
    const loadErrorCode = ref<number | undefined>();
    const loading = ref(true);

    const requestedEnv = computed<PreviewEnv | undefined>(() =>
      isPreviewEnv(route.query.env) ? route.query.env : undefined,
    );

    /**
     * 页面 ID：`pageId` 是本站的 URL 契约，`id` 是后端 `/pages/published` 的参数名。
     *
     * 从 Network 面板复制接口地址过来是最常见的用法，那里用的是 `id`；
     * 只认 `pageId` 会变成「接口明明返回了数据，页面却说页面不存在」，很难自查。
     * 两个都给时以 `pageId` 为准。
     */
    const requestedPageId = computed(() => {
      const fromQuery = route.query.pageId ?? route.query.id;
      return typeof fromQuery === 'string' && fromQuery ? fromQuery : undefined;
    });

    /**
     * 按「模块 slug + 页面路径」调试：`?moduleSlug=new-energy-shaanxi&path=a/b`。
     *
     * 与对外地址同语义，省掉「先查 pageId 再拼 URL」这一步；
     * 与 `pageId` 同时给时以 `pageId` 优先（显式 ID 是无歧义的）。
     */
    const requestedLocator = computed(() => {
      const slug = route.query.moduleSlug;
      const path = route.query.path;
      if (typeof slug !== 'string' || typeof path !== 'string' || !slug || !path) return undefined;
      return { moduleSlug: slug, path };
    });

    const loadNotice = computed(() => {
      if (loadErrorCode.value === 1003) return '登录状态已失效，无法查看该环境的内容';
      return requestedEnv.value ? '该环境暂无内容，或页面不存在' : '';
    });

    const styleSets = ref<StyleSet[]>([]);
    const pageStyleSetIds = ref<string[]>([]);
    const { isDark } = useTheme();
    const mode = computed<'light' | 'dark'>(() => (isDark.value ? 'dark' : 'light'));
    const baseTokens = computed(() => (isDark.value ? darkTokens : lightTokens));
    const effectiveStyleSetIds = computed(() => {
      const effectiveId = pickStyleSetIdForMode(styleSets.value, pageStyleSetIds.value, mode.value);
      return effectiveId ? [effectiveId] : [];
    });

    onMounted(async () => {
      // 请求已在 main.ts 提前发起；这里只收 loading，避免整页遮罩等到数据回来
      dismissAppLoading();
      try {
        const runtime = await takePageRuntime({
          pageId: requestedLocator.value ? undefined : requestedPageId.value,
          moduleSlug: requestedLocator.value?.moduleSlug,
          pagePath: requestedLocator.value?.path,
          pageEnv: requestedEnv.value,
          themeModuleId: route.query.moduleId as string | undefined,
          fallbackToDemo: true,
          trackVisit: true,
        });
        page.value = runtime.page;
        pageModule.value = runtime.module;
        styleSets.value = runtime.styleSets;
        pageStyleSetIds.value = runtime.pageStyleSetIds;
        loadErrorCode.value = runtime.publishedErrorCode;
      } finally {
        loading.value = false;
      }
    });

    return () => {
      const currentPage = page.value;
      if (!currentPage) {
        if (loading.value) {
          return <PageLoadingState mode={mode.value} tokens={baseTokens.value} />;
        }
        const emptyText = loadNotice.value;
        return (
          <div class={css({ width: '100%', height: '100%' })}>
            {emptyText ? (
              <div
                class={css({
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  minHeight: '160px',
                  padding: '16px',
                  fontSize: '13px',
                  color: 'var(--foreground-secondary, #909399)',
                })}
              >
                {emptyText}
              </div>
            ) : null}
          </div>
        );
      }
      return (
        <div class={css({ width: '100%', height: '100%' })}>
          <RendererRoot
            elements={currentPage.elements}
            elementsMap={currentPage.elementsMap}
            overlays={currentPage.overlays || []}
            apis={currentPage.apis}
            variables={currentPage.variables}
            dicts={currentPage.dicts}
            config={currentPage.config}
            module={pageModule.value}
            styleSets={styleSets.value}
            styleSetIds={effectiveStyleSetIds.value}
            mode={mode.value}
            baseTokens={baseTokens.value}
            pageId={currentPage.pageId || requestedPageId.value}
            pageEnv={requestedEnv.value ?? 'prod'}
          />
        </div>
      );
    };
  },
});
