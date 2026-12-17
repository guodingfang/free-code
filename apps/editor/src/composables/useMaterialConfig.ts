import { ref } from 'vue';
import type { MaterialConfig } from '@free-code/types';
import { getMaterialConfigApi } from '@/api';

/** 物料配置是全局的；多个属性面板字段共用一次请求，打开选择器时再强制刷新 */
export const materialConfig = ref<MaterialConfig | null>(null);

let pending: Promise<MaterialConfig | null> | null = null;

export function loadMaterialConfig(force = false): Promise<MaterialConfig | null> {
  if (!force && materialConfig.value) return Promise.resolve(materialConfig.value);
  if (pending) return pending;
  pending = getMaterialConfigApi()
    .then((config) => {
      materialConfig.value = config;
      return config;
    })
    .catch(() => materialConfig.value)
    .finally(() => {
      pending = null;
    });
  return pending;
}
