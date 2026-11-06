import { computed } from 'vue';
import type { ComputedRef } from 'vue';
import type { ConfigType } from '@free-code/types';

export interface ConfigCache {
  /** 取某个元素的解析结果；未建过的按需建一个 computed */
  get(elementId: string): ConfigType;
  /** 结构变化后清理已消失的元素，避免对它们的无效订阅一直留着 */
  prune(elementIds: Set<string>): void;
  size(): number;
}

/**
 * 每元素一个 config computed。
 *
 * 之前是一个 computed 覆盖整张 elementsMap：任何接口落地都会重算全页配置，
 * 且每轮都返回新对象，导致所有图表被判定为「配置变了」而整张重绘。
 * 按元素拆开后，只有读到变化的 apis.x / 字典 / 自身配置的那几条会重算。
 *
 * 结果来自 computed 的缓存：输入没变时返回同一个对象引用，下游 props 比对才能短路。
 */
export function createConfigCache(resolve: (elementId: string) => ConfigType): ConfigCache {
  const cache = new Map<string, ComputedRef<ConfigType>>();
  return {
    get(elementId: string): ConfigType {
      let cached = cache.get(elementId);
      if (!cached) {
        // 在读取（渲染）时创建，冷启动不会给整张表白建一遍
        cached = computed(() => resolve(elementId));
        cache.set(elementId, cached);
      }
      return cached.value;
    },
    prune(elementIds: Set<string>): void {
      cache.forEach((_value, elementId) => {
        if (!elementIds.has(elementId)) cache.delete(elementId);
      });
    },
    size(): number {
      return cache.size;
    },
  };
}
