import { computed, ref, shallowRef, watch } from 'vue';
import { usePageStore } from '@free-code/store';
import { pickStyleSetIdForMode, resolvePageStyleSetIds, type StyleSet, type StyleSetMode } from '@free-code/types';
import { useTheme } from '@free-code/ui';
import { getStyleSetListApi } from '@/api';

/**
 * 全量样式集目录（进程内共享）。
 *
 * `/styleSets/list` 一次返回全部样式集，模块关联的只是其中一个子集 —— 所以目录不按模块
 * 分开缓存，也不需要跟着模块切换重取。
 *
 * 失败时**清空在途标记并抛出**：不能把一次网络抖动缓存成永久空目录，否则 reload 也救不回来。
 */
const catalog = shallowRef<StyleSet[]>([]);
const catalogLoading = ref(false);
let catalogRequest: Promise<StyleSet[]> | null = null;

export async function ensureStyleSetCatalog(force = false): Promise<StyleSet[]> {
  if (force) catalogRequest = null;
  if (catalogRequest) return catalogRequest;
  catalogLoading.value = true;
  catalogRequest = getStyleSetListApi()
    .then((list) => {
      catalog.value = list;
      return list;
    })
    .catch((error) => {
      catalogRequest = null;
      throw error;
    })
    .finally(() => {
      catalogLoading.value = false;
    });
  return catalogRequest;
}

/**
 * 用聚合接口（`pages/bootstrap`）带回的样式集目录播种。
 *
 * 播种后 `ensureStyleSetCatalog` 直接命中 —— 包括 `setPageData` 翻转 `moduleId` 时
 * watcher 的那次调用，启动时不会再多发一条 `/styleSets/list`。`reload()` 仍是强制重取。
 */
export function primeStyleSetCatalog(list: StyleSet[]) {
  catalog.value = list;
  catalogRequest = Promise.resolve(list);
}

/**
 * 页面样式集目录与生效 id：moduleStyleSetIds（模块关联的有序子集）→ pageStyleSetIds
 * （三态解析 + 按当前模式的单选）→ canvasStyleSetIds（画布根 Provider 只吃页面那一条）。
 * `styleSets` 仍是模块关联子集，不是全量目录。
 */
export function useStyleSetCatalog() {
  const pageStore = usePageStore();
  const { isDark } = useTheme();

  const catalogMap = computed(() => new Map(catalog.value.map((styleSet) => [String(styleSet.id), styleSet])));
  /** 模块给的是原始 id 列表；目录里已经不存在的（如被软删）不展示，顺序保持模块配置顺序 */
  const moduleStyleSetIds = computed(() => pageStore.moduleStyleSetIds.filter((id) => catalogMap.value.has(id)));
  const styleSets = computed(() => moduleStyleSetIds.value.map((id) => catalogMap.value.get(id) as StyleSet));
  const currentMode = computed<StyleSetMode>(() => (isDark.value ? 'dark' : 'light'));
  // 页面把浅色、深色两条存在同一个数组里，画布只吃当前模式的那一条：样式集是「替换」，
  // 两条一起喂进去等于让另一种模式的配色参与合并
  const pageStyleSetIds = computed(() => {
    const effectiveId = pickStyleSetIdForMode(
      styleSets.value,
      resolvePageStyleSetIds(pageStore.styleSetIds, moduleStyleSetIds.value),
      currentMode.value,
    );
    return effectiveId ? [effectiveId] : [];
  });
  // 画布根 Provider 只拿页面那一条。元素级样式集由 DropElement 各自的 Provider 追加——
  // 都塞进根 Provider 的话，最后一个元素级样式集会把页面级整体替换掉（替换语义下就是「页面选了没反应」）
  const canvasStyleSetIds = computed(() => pageStyleSetIds.value);

  // 目录是全量的，一次就够；页面没有归属模块时不发请求
  watch(
    () => pageStore.moduleId,
    (moduleId) => {
      if (moduleId) void ensureStyleSetCatalog().catch(() => undefined);
    },
    { immediate: true },
  );

  return {
    styleSets,
    loading: catalogLoading,
    moduleStyleSetIds,
    currentMode,
    pageStyleSetIds,
    canvasStyleSetIds,
    reload: (force = true) => ensureStyleSetCatalog(force),
  };
}
