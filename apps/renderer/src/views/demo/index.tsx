import { computed, defineComponent, onMounted, ref } from 'vue';
import { css } from '@emotion/css';
import { useRoute } from 'vue-router';
import { RendererRoot } from '@free-code/renderer';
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
          pageId: route.query.pageId as string | undefined,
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
        const emptyText = loadNotice.value || (loading.value ? '页面加载中…' : '');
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
            pageId={currentPage.pageId || (route.query.pageId as string | undefined)}
            pageEnv={requestedEnv.value ?? 'prod'}
          />
        </div>
      );
    };
  },
});
