import { computed, defineComponent, onMounted, ref } from 'vue';
import { css } from '@emotion/css';
import { useRoute } from 'vue-router';
import { RendererRoot } from '@free-code/renderer';
import { darkTokens, lightTokens, useTheme } from '@free-code/ui';
import { pickStyleSetIdForMode, type ModuleItem, type PageSchema, type StyleSet } from '@free-code/types';
import { dismissAppLoading } from '@free-code/utils';
import { loadPageRuntime } from '@free-code/renderer/runtime';

export default defineComponent({
  setup() {
    const route = useRoute();
    const page = ref<PageSchema | null>(null);
    /** 页面归属模块详情：L1 拦截器 + 多环境配置（envs）+ 样式集都出自这一份 */
    const pageModule = ref<ModuleItem | null>(null);

    // —— 样式集 ——
    // 生效顺序：页面三态解析 → 模块有序 id；元素级样式集单独追加进目录供子树 Provider 使用
    const styleSets = ref<StyleSet[]>([]);
    const pageStyleSetIds = ref<string[]>([]);
    const { isDark } = useTheme();
    const mode = computed<'light' | 'dark'>(() => (isDark.value ? 'dark' : 'light'));
    const baseTokens = computed(() => (isDark.value ? darkTokens : lightTokens));
    // 页面级样式集是「每种模式一条 + 替换」：只把当前模式命中的那条喂给根 Provider
    const effectiveStyleSetIds = computed(() => {
      const effectiveId = pickStyleSetIdForMode(styleSets.value, pageStyleSetIds.value, mode.value);
      return effectiveId ? [effectiveId] : [];
    });

    onMounted(async () => {
      try {
        const runtime = await loadPageRuntime({
          pageId: route.query.pageId as string | undefined,
          themeModuleId: route.query.moduleId as string | undefined,
          fallbackToDemo: true,
          trackVisit: true,
        });
        page.value = runtime.page;
        pageModule.value = runtime.module;
        styleSets.value = runtime.styleSets;
        pageStyleSetIds.value = runtime.pageStyleSetIds;
      } finally {
        // 首屏加载层（index.html 的 #app-loading）等到页面 + 主题都就位再收
        dismissAppLoading();
      }
    });

    return () => {
      const currentPage = page.value;
      if (!currentPage) {
        return <div class={css({ width: '100%', height: '100%' })} />;
      }
      return (
        <div class={css({ width: '100%', height: '100%' })}>
          <RendererRoot
            elements={currentPage.elements}
            elementsMap={currentPage.elementsMap}
            apis={currentPage.apis}
            variables={currentPage.variables}
            dicts={currentPage.dicts}
            config={currentPage.config}
            module={pageModule.value}
            styleSets={styleSets.value}
            styleSetIds={effectiveStyleSetIds.value}
            mode={mode.value}
            baseTokens={baseTokens.value}
          />
        </div>
      );
    };
  },
});
