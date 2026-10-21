import { computed, defineComponent, onMounted, ref } from 'vue';
import { css } from '@emotion/css';
import { useRoute } from 'vue-router';
import { RendererRoot } from '@free-code/renderer';
import { darkTokens, lightTokens, useTheme } from '@free-code/ui';
import {
  collectElementStyleSetIds,
  resolvePageStyleSetIds,
  uniqueStyleSetIds,
  type PageSchema,
  type StyleSet,
} from '@free-code/types';
import { getDemoPageApi, getModuleApi, getPageApi, getStyleSetsApi, trackVisitApi } from '@/api';
import { cs } from '@free-code/utils/style';

export default defineComponent({
  setup() {
    const route = useRoute();
    const page = ref<PageSchema | null>(null);

    // —— 样式集 ——
    // 生效顺序：页面三态解析 → 模块有序 id；元素级样式集单独追加进目录供子树 Provider 使用
    const styleSets = ref<StyleSet[]>([]);
    const styleSetIds = ref<string[]>([]);
    const { isDark } = useTheme();
    const mode = computed<'light' | 'dark'>(() => (isDark.value ? 'dark' : 'light'));
    const baseTokens = computed(() => (isDark.value ? darkTokens : lightTokens));

    const loadStyleSets = async (moduleId: string, pageStyleSetIds?: string[]) => {
      const moduleData = await getModuleApi(moduleId);
      const moduleStyleSetIds = moduleData?.styleSetIds || [];
      const effectiveIds = resolvePageStyleSetIds(pageStyleSetIds, moduleStyleSetIds);
      const elementStyleSetIds = collectElementStyleSetIds(page.value?.elementsMap);
      const allIds = uniqueStyleSetIds([...effectiveIds, ...elementStyleSetIds]);
      styleSetIds.value = effectiveIds;
      if (!allIds.length) return;
      styleSets.value = await getStyleSetsApi(allIds);
    };

    onMounted(async () => {
      const pageId = route.query.pageId as string | undefined;
      // query 显式指定优先；否则用页面归属的 moduleId（页面关联模块后自动应用该模块关联的样式集主题）
      const queryModuleId = route.query.moduleId as string | undefined;
      let loaded: PageSchema | null = null;
      if (pageId) {
        // renderer 嵌在别人的演示页里：请求失败**绝不能让页面白屏**，所以每段 await 都兜住，
        // 失败即回落演示数据（原来只靠判 code，传输层失败会抛穿 onMounted）
        try {
          loaded = await getPageApi(pageId);
          if (loaded) {
            page.value = loaded;
            // 预览访问计入看板统计
            trackVisitApi().catch(() => undefined);
          }
        } catch {
          // 传输层错误已由 errorMessageResponseInterceptor 提示，这里只管走回落分支
        }
      }
      if (!loaded) {
        // 无 pageId（演示模式）或加载失败：从后端拉演示页面
        try {
          loaded = await getDemoPageApi();
          if (loaded) page.value = loaded;
        } catch {
          // 演示数据也拿不到就保持 page 为 null：模板会渲染空 div，不白屏、不抛穿 onMounted
        }
      }
      const moduleId = queryModuleId || loaded?.moduleId;
      // fire-and-forget：样式集只是主题叠加，取不到不该影响页面本身（与上面的 trackVisit 同款兜底）
      if (moduleId) {
        loadStyleSets(moduleId, loaded?.styleSetIds).catch(() => undefined);
      }
    });

    return () => {
      const currentPage = page.value;
      if (!currentPage) {
        return <div class={css(cs.wid_100, cs.hei_100)} />;
      }
      return (
        <div class={css(cs.wid_100, cs.hei_100)}>
          <RendererRoot
            elements={currentPage.elements}
            elementsMap={currentPage.elementsMap}
            apis={currentPage.apis}
            variables={currentPage.variables}
            config={currentPage.config}
            styleSets={styleSets.value}
            styleSetIds={styleSetIds.value}
            mode={mode.value}
            baseTokens={baseTokens.value}
          />
        </div>
      );
    };
  },
});
