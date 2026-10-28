import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import type { ComponentConfigItem } from '@free-code/types';
import { storeRequestClient } from '../request';

export const useComponentStore = defineStore('component', () => {
  /** 全量组件配置列表 */
  const configs = ref<ComponentConfigItem[]>([]);
  /** 是否已加载 */
  const loaded = ref(false);
  const loading = ref(false);

  /** type → config 的快速查找 Map */
  const configMap = computed<Record<string, ComponentConfigItem>>(() => {
    const map: Record<string, ComponentConfigItem> = {};
    for (const configItem of configs.value) map[configItem.type] = configItem;
    return map;
  });

  /** 按 type 获取配置 */
  function getConfig(type: string): ComponentConfigItem | undefined {
    return configMap.value[type];
  }

  /**
   * 获取指定 type 的 childTypes —— 后端是**扁平**的允许列表（`string[]`），null / 空 = 不限制。
   *
   * 这里**不做** `{ 插槽: [类型] }` 的还原：`PgComponentConfig.childTypes` 没有"按插槽分别限制"
   * 这一维，凭空造出来就是编数据。要恢复按插槽限制，得先让后端给个装得下插槽维度的结构。
   */
  function getChildTypes(type: string): string[] | null {
    return configMap.value[type]?.childTypes ?? null;
  }

  /** 判断 type 是否禁用 */
  function isDisabled(type: string): boolean {
    return configMap.value[type]?.disabled ?? false;
  }

  /** 判断 type 是否允许拖入指定父组件（限制对所有插槽统一生效，故无插槽参数） */
  function isChildAllowed(type: string, childType: string): boolean {
    const allowed = getChildTypes(type);
    if (!allowed || allowed.length === 0) return true; // null / 空 = 不限制
    return allowed.includes(childType);
  }

  /**
   * 后端整数字段 → 前端类型：`disabled` 是 integer 0/1，`id` 是 integer。
   * 这里的 `id` 必须转成 string —— `updateConfig` 用 `configItem.id === id` 找行，
   * 两侧不同型就永远匹配不上（静默不更新）。`childTypes` 后端已经是扁平的 `string[]`。
   */
  function normalizeConfig(configItem: ComponentConfigItem): ComponentConfigItem {
    const raw: { id?: unknown; disabled?: unknown; childTypes?: unknown } = configItem;
    return {
      ...configItem,
      id: String(raw.id),
      disabled: raw.disabled === 1 || raw.disabled === '1' || raw.disabled === true,
      childTypes: Array.isArray(raw.childTypes) ? raw.childTypes.map((type) => String(type)) : null,
    };
  }

  /**
   * 在途请求：启动预热与画布挂载会同时调用，只发一次。
   * 只在途去重、不缓存失败 —— 失败后清空，下次挂载还能重试。
   */
  let configRequest: Promise<void> | null = null;

  /**
   * 从后端拉取全量组件配置。
   * 已加载（含空列表）直接返回；`force` 强制重取（管理端改完配置后需要时用）。
   */
  function fetchConfigs(force = false): Promise<void> {
    if (force) configRequest = null;
    if (!force && (loaded.value || configRequest)) return configRequest ?? Promise.resolve();
    loading.value = true;
    const request = (async () => {
      try {
        // storeRequestClient 已解信封：成功时直接拿到 data 节点（数组）
        const list = await storeRequestClient.post<ComponentConfigItem[]>('/component-configs/list', {});
        if (Array.isArray(list)) {
          configs.value = list.map(normalizeConfig);
          loaded.value = true;
        }
      } catch (error) {
        configRequest = null;
        console.warn('[ComponentConfigStore] fetchConfigs failed:', error);
      } finally {
        loading.value = false;
      }
    })();
    configRequest = request;
    return request;
  }

  /**
   * 用聚合接口（`pages/bootstrap`）带回的配置播种。
   *
   * 归一与 `fetchConfigs` 同一套（id → string、disabled → boolean、childTypes → string[]）；
   * 播种后 `loaded = true`，组件仓库挂载时不会再为同一份数据发一次 `/component-configs/list`。
   */
  function setConfigs(list: ComponentConfigItem[]) {
    if (!Array.isArray(list)) return;
    configs.value = list.map(normalizeConfig);
    loaded.value = true;
  }

  /** 单条更新（PATCH） */
  async function updateConfig(id: string, patch: Partial<ComponentConfigItem>) {
    const updated = await storeRequestClient.post<ComponentConfigItem>('/component-configs/update', { id, ...patch });
    if (updated) {
      const index = configs.value.findIndex((configItem) => configItem.id === id);
      // 后端返回的 id 是整数、disabled 是 0/1，入 store 前统一归一
      if (index !== -1) configs.value[index] = normalizeConfig(updated);
    }
    return updated;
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
    setConfigs,
    updateConfig,
  };
});
