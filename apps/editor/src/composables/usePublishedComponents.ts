import { ref, shallowRef } from 'vue';
import type { ComponentAsset } from '@free-code/types';
import { getPublishedComponentsApi } from '@/api';

/**
 * 已发布组件列表（左栏「组合组件」「业务组件」两个页签共用）。
 *
 * 模块级共享状态：两个页签挂载时机不同（页签已懒加载），但数据源与交互完全一致，
 * 共享一份列表 + 在途去重，切换页签不会重复请求。
 *
 * 失败不缓存：只在途去重，结算后清空标记；下次挂载 / 显式 `load()` 可以重试。
 */
const list = shallowRef<ComponentAsset[]>([]);
const loading = ref(false);
const loaded = ref(false);
let listRequest: Promise<void> | null = null;

export function usePublishedComponents() {
  const load = (force = false): Promise<void> => {
    if (force) listRequest = null;
    if (!force && (loaded.value || listRequest)) return listRequest ?? Promise.resolve();
    loading.value = true;
    const request = (async () => {
      try {
        const result = await getPublishedComponentsApi();
        list.value = result.list;
        loaded.value = true;
      } finally {
        loading.value = false;
        listRequest = null;
      }
    })();
    listRequest = request;
    return request;
  };

  /**
   * 「存为组件」成功后调用：标记过期，下次挂载页签重新取。
   * 已挂载的列表保持现状（与改动前「只在挂载时取一次」的行为一致）。
   */
  const invalidate = () => {
    listRequest = null;
    loaded.value = false;
  };

  return { list, loading, loaded, load, invalidate };
}
