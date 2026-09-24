import { computed, defineComponent, onMounted, ref } from 'vue';
import { css } from '@emotion/css';
import { useRoute } from 'vue-router';
import { RendererRoot } from '@free-code/renderer';
import { ThemeScope, darkTokens, lightTokens, resolveTheme, useTheme } from '@free-code/ui';
import * as pageApi from '@/api/page';
import { getModule } from '@/api/module';
import { getStyleSets } from '@/api/styleSet';
import { cs } from '@free-code/utils/style';

export default defineComponent({
  setup() {
    const route = useRoute();
    const page = ref<any>(null);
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
      const moduleData = await getModule(moduleId);
      if (moduleData.code !== 0 || !moduleData.data) return;
      const styleSetIds = moduleData.data.styleSetIds || [];
      if (!styleSetIds.length) return;
      const response = await getStyleSets(styleSetIds);
      if (response.code !== 0 || !response.data.length) return;
      mergedTokens.value = Object.assign({}, ...response.data.map((styleSet) => styleSet.tokens));
    };

    onMounted(async () => {
      const pageId = route.query.pageId as string | undefined;
      // query 显式指定优先；否则用页面归属的 moduleId（页面关联模块后自动应用该模块勾选的样式集主题）
      const queryModuleId = route.query.moduleId as string | undefined;
      let loaded: any = null;
      if (pageId) {
        const response = await pageApi.getPage(pageId);
        if (response.code === 0 && response.data) {
          loaded = response.data;
          page.value = loaded;
          // 预览访问计入看板统计（mock server 内自增）
          pageApi.trackVisit().catch(() => undefined);
        }
      }
      if (!loaded) {
        // 无 pageId（演示模式）：从 mock-server 拉演示页面
        const demo = await pageApi.getDemoPage();
        if (demo.code === 0 && demo.data) {
          loaded = demo.data;
          page.value = loaded;
        }
      }
      const moduleId = queryModuleId || loaded?.moduleId;
      if (moduleId) loadStyleSets(moduleId);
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
