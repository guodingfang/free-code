import { computed, defineComponent, onMounted, ref } from 'vue';
import { css } from '@emotion/css';
import { useRoute } from 'vue-router';
import { RendererRoot } from '@free-code/renderer';
import { darkTokens, lightTokens, useTheme } from '@free-code/ui';
import {
  collectElementStyleSetIds,
  pickStyleSetIdForMode,
  resolvePageStyleSetIds,
  uniqueStyleSetIds,
  type ModuleItem,
  type PageSchema,
  type StyleSet,
} from '@free-code/types';
import { dismissAppLoading } from '@free-code/utils';
import { getDemoPageApi, getModuleApi, getPageApi, getStyleSetsApi, trackVisitApi } from '@/api';

export default defineComponent({
  setup() {
    const route = useRoute();
    const page = ref<PageSchema | null>(null);
    /** 页面归属模块详情：L1 拦截器 + 多环境配置（envs）+ 样式集都出自这一份 */
    const pageModule = ref<ModuleItem | null>(null);

    // —— 样式集 ——
    // 生效顺序：页面三态解析 → 模块有序 id；元素级样式集单独追加进目录供子树 Provider 使用
    const styleSets = ref<StyleSet[]>([]);
    const styleSetIds = ref<string[]>([]);
    const { isDark } = useTheme();
    const mode = computed<'light' | 'dark'>(() => (isDark.value ? 'dark' : 'light'));
    const baseTokens = computed(() => (isDark.value ? darkTokens : lightTokens));
    // 页面级样式集是「每种模式一条 + 替换」：只把当前模式命中的那条喂给根 Provider
    const effectiveStyleSetIds = computed(() => {
      const effectiveId = pickStyleSetIdForMode(styleSets.value, styleSetIds.value, mode.value);
      return effectiveId ? [effectiveId] : [];
    });

    const loadStyleSets = async (moduleData: ModuleItem, pageStyleSetIds?: string[]) => {
      const moduleStyleSetIds = moduleData.styleSetIds || [];
      const effectiveIds = resolvePageStyleSetIds(pageStyleSetIds, moduleStyleSetIds);
      const elementStyleSetIds = collectElementStyleSetIds(page.value?.elementsMap);
      const allIds = uniqueStyleSetIds([...effectiveIds, ...elementStyleSetIds]);
      styleSetIds.value = effectiveIds;
      if (!allIds.length) return;
      styleSets.value = await getStyleSetsApi(allIds);
    };

    const loadPage = async () => {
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
        } catch {
          // 演示数据也拿不到就保持 page 为 null：模板会渲染空 div，不白屏、不抛穿 onMounted
        }
      }
      // 模块详情必须**在挂载前**拿到：RendererRoot 一挂载就会把数据源同步进 store，autoLoad 的
      // 首屏请求在挂载后由自动加载队列按页面接口顺序串行发出，模块 envs（地址映射）与 L1 拦截器
      // 都是发请求那一刻读的，晚一步就吃不到。
      // 请求配置用**页面归属模块**；query 里的 moduleId 只覆盖主题（与样式集的既有口径一致）。
      const contextModuleId = loaded?.moduleId ? String(loaded.moduleId) : queryModuleId;
      if (contextModuleId) {
        try {
          pageModule.value = await getModuleApi(contextModuleId);
        } catch {
          pageModule.value = null;
        }
      }
      if (loaded) page.value = loaded;
      // 样式集只是主题叠加，取不到不该影响页面本身（与上面的 trackVisit 同款兜底）；
      // 这里仍然 await：页面已经渲染，只是还被首屏加载层遮着，等到主题就位再一起露出来
      const themeModuleId = queryModuleId || (loaded?.moduleId ? String(loaded.moduleId) : undefined);
      if (themeModuleId) {
        const themeModule =
          pageModule.value && String(pageModule.value.id) === String(themeModuleId)
            ? pageModule.value
            : await getModuleApi(String(themeModuleId)).catch(() => null);
        if (themeModule) await loadStyleSets(themeModule, loaded?.styleSetIds).catch(() => undefined);
      }
    };

    onMounted(async () => {
      try {
        await loadPage();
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
