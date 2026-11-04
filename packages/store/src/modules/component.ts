import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { NO_CHILD_COMPONENT_TYPE } from '@free-code/types';
import type { ComponentConfigItem } from '@free-code/types';

export const useComponentStore = defineStore('component', () => {
  const configs = ref<ComponentConfigItem[]>([]);

  const configMap = computed<Record<string, ComponentConfigItem>>(() => {
    const map: Record<string, ComponentConfigItem> = {};
    for (const configItem of configs.value) map[configItem.type] = configItem;
    return map;
  });

  function getConfig(type: string): ComponentConfigItem | undefined {
    return configMap.value[type];
  }

  /**
   * childTypes 后端是扁平允许列表，null / 空 = 不限制。**不做**按插槽还原：
   * bootstrap 的面板视图没有插槽维度，凭空造就是编数据。
   */
  function getChildTypes(type: string): string[] | null {
    return configMap.value[type]?.childTypes ?? null;
  }

  function isDisabled(type: string): boolean {
    return configMap.value[type]?.disabled ?? false;
  }

  /** 判断 type 是否允许拖入指定父组件（限制对所有插槽统一生效，故无插槽参数） */
  function isChildAllowed(type: string, childType: string): boolean {
    const allowed = getChildTypes(type);
    if (!allowed || allowed.length === 0) return true;
    if (allowed.includes(NO_CHILD_COMPONENT_TYPE)) return false;
    return allowed.includes(childType);
  }

  /** 后端整数字段 → 前端类型：`id` 必须转 string，否则按 id 查表两侧不同型会静默查不到 */
  function normalizeConfig(configItem: ComponentConfigItem): ComponentConfigItem {
    const raw: { id?: unknown; disabled?: unknown; childTypes?: unknown; category?: unknown } = configItem;
    return {
      ...configItem,
      id: String(raw.id),
      // category 缺失时按 composite 兜底：business 与 composite 的 source 都是 custom，无法反推
      category: raw.category === 'system' || raw.category === 'business' ? raw.category : 'composite',
      disabled: raw.disabled === 1 || raw.disabled === '1' || raw.disabled === true,
      childTypes: Array.isArray(raw.childTypes) ? raw.childTypes.map((type) => String(type)) : null,
    };
  }

  /**
   * 归一 `pages/bootstrap` 带回的面板配置（id → string、disabled → boolean、childTypes → string[]）。
   * `/api/component-configs/*` 已整体下线，bootstrap 是编辑器面板的唯一数据源。
   */
  function setConfigs(list: ComponentConfigItem[]) {
    if (!Array.isArray(list)) return;
    configs.value = list.map(normalizeConfig);
  }

  return {
    configs,
    configMap,
    getConfig,
    getChildTypes,
    isDisabled,
    isChildAllowed,
    setConfigs,
  };
});
