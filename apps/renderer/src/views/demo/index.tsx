import { computed, defineComponent, onMounted, ref } from 'vue';
import { css } from '@emotion/css';
import { useRoute } from 'vue-router';
import { RendererRoot } from '@free-code/renderer';
import { ThemeScope, darkTokens, lightTokens, resolveTheme, useTheme } from '@free-code/ui';
import type { PageSchema } from '@free-code/types';
import { getDemoPageApi, getModuleApi, getPageApi, getStyleSetsApi, trackVisitApi } from '@/api';
import { cs } from '@free-code/utils/style';

export default defineComponent({
  setup() {
    const route = useRoute();
    const page = ref<PageSchema | null>(null);
    const scopeEl = ref<HTMLElement>();

    // 样式集主题 token 覆盖（module.styleSetIds → 样式集 → 按序合并 tokens）
    const mergedTokens = ref<Record<string, string> | null>(null);
    const { isDark } = useTheme();
    const baseTokens = computed(() => (isDark.value ? darkTokens : lightTokens));
    const themeOverrides = computed(() => {
      if (!mergedTokens.value) return undefined;
      return resolveTheme({ ...baseTokens.value, ...mergedTokens.value });
    });
    const themeMode = computed<'light' | 'dark'>(() => (isDark.value ? 'dark' : 'light'));

    const loadStyleSets = async (moduleId: string) => {
      const moduleData = await getModuleApi(moduleId);
      if (!moduleData) return;
      const styleSetIds = moduleData.styleSetIds || [];
      if (!styleSetIds.length) return;
      const styleSets = await getStyleSetsApi(styleSetIds);
      if (!styleSets.length) return;
      mergedTokens.value = Object.assign({}, ...styleSets.map((styleSet) => styleSet.tokens));
    };

    onMounted(async () => {
      const pageId = route.query.pageId as string | undefined;
      // query 显式指定优先；否则用页面归属的 moduleId（页面关联模块后自动应用该模块勾选的样式集主题）
      const queryModuleId = route.query.moduleId as string | undefined;
      let loaded: PageSchema | null = null;
      if (pageId) {
        // renderer 嵌在别人的演示页里：请求失败**绝不能让页面白屏**，所以每段 await 都兜住，
        // 失败即回落演示数据（原来只靠判 code，传输层失败会抛穿 onMounted）
        try {
          loaded = await getPageApi(pageId);
          if (loaded) {
            page.value = loaded;
            // 预览访问计入看板统计（mock server 内自增）
            trackVisitApi().catch(() => undefined);
          }
        } catch {
          // 传输层错误已由 errorMessageResponseInterceptor 提示，这里只管走回落分支
        }
      }
      if (!loaded) {
        // 无 pageId（演示模式）或加载失败：从 mock-server 拉演示页面
        try {
          loaded = await getDemoPageApi();
          if (loaded) page.value = loaded;
        } catch {
          // 演示数据也拿不到就保持 page 为 null：模板会渲染空 div，不白屏、不抛穿 onMounted
        }
      }
      const moduleId = queryModuleId || loaded?.moduleId;
      // fire-and-forget：样式集只是主题叠加，取不到不该影响页面本身（与上面的 trackVisit 同款兜底）
      if (moduleId) loadStyleSets(moduleId).catch(() => undefined);
    });

    return () => {
      const currentPage = page.value;
      if (!currentPage) {
        return <div class={css(cs.wid_100, cs.hei_100)} />;
      }
      const content = (
        <RendererRoot
          elements={currentPage.elements}
          elementsMap={currentPage.elementsMap}
          apis={currentPage.apis}
          variables={currentPage.variables}
          config={currentPage.config}
        />
      );
      const overrides = themeOverrides.value;
      if (!overrides) {
        return <div class={css(cs.wid_100, cs.hei_100)}>{content}</div>;
      }
      // ThemeScope 渲染为空，只把主题变量作用到 scopeEl 元素上（不包裹内容，否则内容会被吞掉）
      return (
        <div ref={scopeEl} class={css(cs.wid_100, cs.hei_100)}>
          {content}
          <ThemeScope elementRef={scopeEl} mode={themeMode.value} overrides={overrides} />
        </div>
      );
    };
  },
});
