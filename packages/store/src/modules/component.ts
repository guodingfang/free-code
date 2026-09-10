import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { HttpClient } from '@free-code/utils';
import type { ComponentConfigItem } from '@free-code/types';

export const useComponentStore = defineStore('component', () => {
  /** 全量组件配置列表 */
  const configs = ref<ComponentConfigItem[]>([]);
  /** 是否已加载 */
  const loaded = ref(false);
  const loading = ref(false);

  /** type → config 的快速查找 Map */
  const configMap = computed<Record<string, ComponentConfigItem>>(() => {
    const map: Record<string, ComponentConfigItem> = {};
    for (const c of configs.value) map[c.type] = c;
    return map;
  });

  /** 按 type 获取配置 */
  function getConfig(type: string): ComponentConfigItem | undefined {
    return configMap.value[type];
  }

  /** 获取指定 type 的 childTypes（null=不限制） */
  function getChildTypes(type: string): Record<string, string[]> | null {
    return configMap.value[type]?.childTypes ?? null;
  }

  /** 判断 type 是否禁用 */
  function isDisabled(type: string): boolean {
    return configMap.value[type]?.disabled ?? false;
  }

  /** 判断 type 是否允许拖入指定 slot */
  function isChildAllowed(type: string, slotName: string, childType: string): boolean {
    const childTypes = getChildTypes(type);
    if (!childTypes) return true; // null=不限制
    const allowed = childTypes[slotName];
    if (!allowed) return true; // 未配置该插槽=不限制
    return allowed.includes(childType);
  }

  /** 从 mock-server 拉取全量组件配置 */
  async function fetchConfigs() {
    if (loading.value) return;
    loading.value = true;
    try {
      const res = await HttpClient.post('/component-configs/list', {});
      // res.data 是 ApiResponse 包装层，res.data.data 才是真正的数组
      const list = res.data?.data ?? res.data;
      if (Array.isArray(list)) {
        configs.value = list;
        loaded.value = true;
      }
    } catch (e) {
      console.warn('[ComponentConfigStore] fetchConfigs failed:', e);
    } finally {
      loading.value = false;
    }
  }

  /** 单条更新（PATCH） */
  async function updateConfig(id: string, patch: Partial<ComponentConfigItem>) {
    const res = await HttpClient.post('/component-configs/update', { id, ...patch });
    if (res.data) {
      const idx = configs.value.findIndex((c) => c.id === id);
      if (idx !== -1) configs.value[idx] = res.data;
    }
    return res.data;
  }

  return {
    configs,
    loaded,
    loading,
    configMap,
    getConfig,
    getChildTypes,
    isDisabled,
    isChildAllowed,
    fetchConfigs,
    updateConfig,
  };
});
