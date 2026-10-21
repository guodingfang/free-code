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
 * 字典运行时 store：按 dictType 持有字典项并缓存（P0 §2 属性绑定「字典」来源）。
 * 数据来源有两种：
 *  1. 引用模式：ensureLoaded 幂等请求 /dicts/list，多组件共享同一份数据；
 *  2. 页面本地 / 快照：setItems 直接写入页面 JSON 里的条目，不请求接口。
 */
export const useDictStore = defineStore('dict', {
  state: () => ({
    /** dictType → 字典运行时状态（响应式） */
    dicts: {} as Record<string, DictState>,
  }),
  actions: {
    /**
     * 写入页面本地 / 快照字典的条目（不请求接口）。
     * 先落状态，后续 FreeRender 的 ensureLoaded 因状态已存在而跳过请求。
     * 拷贝一份条目，避免 store 里的运行时改动反向污染页面 JSON。
     */
    setItems(dictType: string, items: DictEntry[]): void {
      this.dicts[dictType] = reactive({
        items: items.map((item) => ({ ...item })),
        loading: false,
        error: undefined,
      });
    },
    /** 移除某字典的运行时状态（页面删除本地字典时调用） */
    remove(dictType: string): void {
      delete this.dicts[dictType];
    },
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
