import { defineStore } from 'pinia';
import { reactive } from 'vue';
import type { DictEntry } from '@free-code/types';
import { HttpClient } from '@free-code/utils';

interface DictState {
  items: DictEntry[];
  loading: boolean;
  error: any;
}

/**
 * 字典运行时 store：按 dictType 拉取字典项并缓存（P0 §2 属性绑定「字典」来源）。
 * 镜像 data.ts 的 reactive 状态 + HttpClient 取数；ensureLoaded 幂等，多组件引用共享同一份数据。
 * 页面本身不含字典数据，运行时按 dictType 实时引用（模块注册中心模式，非快照）。
 */
export const useDictStore = defineStore('dict', {
  state: () => ({
    /** dictType → 字典运行时状态（响应式） */
    dicts: {} as Record<string, DictState>,
  }),
  actions: {
    /** 幂等加载：已有状态则跳过（多组件引用同一 dictType 共享，不重复请求） */
    ensureLoaded(dictType: string): Promise<void> {
      if (this.dicts[dictType]) return Promise.resolve();
      // 必须是 reactive 代理：后续 dictState.items/loading/error 赋值走 set trap 触发响应式渲染（同 data.ts）
      const dictState: DictState = reactive({ items: [], loading: true, error: undefined });
      this.dicts[dictType] = dictState;
      return HttpClient.post('/dicts/list', { dictType, page: 1, pageSize: 1 })
        .then((response: any) => {
          const body = response?.data ?? response; // axios response.data = ApiResponse 包络
          dictState.items = body?.data?.list?.[0]?.items ?? [];
        })
        .catch((error) => {
          dictState.error = error;
          console.error(`[DictEngine] 字典 ${dictType} 加载失败:`, error);
        })
        .finally(() => {
          dictState.loading = false;
        });
    },
  },
});
