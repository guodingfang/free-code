import { computed, ref, watch } from 'vue';
import { usePageStore } from '@free-code/store';
import { collectElementStyleSetIds, resolvePageStyleSetIds, uniqueStyleSetIds, type StyleSet } from '@free-code/types';
import { getStyleSetsByModuleApi } from '@/api';

/**
 * 同一模块的样式集目录只请求一次：
 * 画布、左面板「设置」、右面板「页面信息」会同时使用，避免三处各拉一遍。
 */
const catalogRequests = new Map<string, Promise<StyleSet[]>>();

function requestCatalog(moduleId: string): Promise<StyleSet[]> {
  let request = catalogRequests.get(moduleId);
  if (!request) {
    request = getStyleSetsByModuleApi(moduleId).catch(() => [] as StyleSet[]);
    catalogRequests.set(moduleId, request);
  }
  return request;
}

/**
 * 页面样式集目录与生效 id。
 *
 * - `moduleStyleSetIds`：模块关联的有序 id（后端返回顺序）
 * - `pageStyleSetIds`：页面三态解析后的生效 id（跟随模块 / 不使用 / 覆盖）
 * - `canvasStyleSetIds`：页面级 + 元素级，供画布 ThemeProvider 一次注入
 */
export function useStyleSetCatalog() {
  const pageStore = usePageStore();
  const styleSets = ref<StyleSet[]>([]);
  const loading = ref(false);
  let requestSequence = 0;

  const moduleStyleSetIds = computed(() => styleSets.value.map((styleSet) => String(styleSet.id)));
  const pageStyleSetIds = computed(() => resolvePageStyleSetIds(pageStore.styleSetIds, moduleStyleSetIds.value));
  const canvasStyleSetIds = computed(() =>
    uniqueStyleSetIds([...pageStyleSetIds.value, ...collectElementStyleSetIds(pageStore.elementsMap)]),
  );

  const load = async (moduleId?: string | null) => {
    const sequence = ++requestSequence;
    if (!moduleId) {
      styleSets.value = [];
      return;
    }
    loading.value = true;
    try {
      const result = await requestCatalog(moduleId);
      // 模块切换期间旧请求返回：丢弃，避免覆盖新模块目录
      if (sequence !== requestSequence) return;
      styleSets.value = result;
    } finally {
      if (sequence === requestSequence) loading.value = false;
    }
  };

  watch(
    () => pageStore.moduleId,
    (moduleId) => {
      load(moduleId);
    },
    { immediate: true },
  );

  return {
    styleSets,
    loading,
    moduleStyleSetIds,
    pageStyleSetIds,
    canvasStyleSetIds,
    reload: () => load(pageStore.moduleId),
  };
}
