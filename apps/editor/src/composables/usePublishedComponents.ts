import { ref, shallowRef } from 'vue';
import type { Ref, ShallowRef } from 'vue';
import type { ComponentCategory, ComponentVO } from '@free-code/types';
import { getPublishedComponentsApi } from '@/api';

interface PublishedComponentState {
  list: ShallowRef<ComponentVO[]>;
  loading: Ref<boolean>;
  loaded: Ref<boolean>;
  request: Promise<void> | null;
  /** 请求序号：强制刷新与在途请求撞车时，只认最后一次，旧响应不能覆盖新列表 */
  seq: number;
}

/** 按类别各存一份：组合组件要 content，业务组件只按 code 拖入，请求参数不同不能共用 */
const stateMap = new Map<ComponentCategory, PublishedComponentState>();

function stateOf(category: ComponentCategory): PublishedComponentState {
  let state = stateMap.get(category);
  if (!state) {
    state = {
      list: shallowRef<ComponentVO[]>([]),
      loading: ref(false),
      loaded: ref(false),
      request: null,
      seq: 0,
    };
    stateMap.set(category, state);
  }
  return state;
}

/**
 * 已发布组件列表（左栏「组合组件」「业务组件」两个页签）。
 *
 * 模块级共享状态：两个页签挂载时机不同（页签已懒加载），同一类别共享列表 + 在途去重。
 * 失败不缓存：只在途去重，结算后清空标记；下次挂载 / 显式 `load()` 可以重试。
 */
export function usePublishedComponents(category: ComponentCategory) {
  const state = stateOf(category);

  const load = (force = false): Promise<void> => {
    if (!force && (state.loaded.value || state.request)) return state.request ?? Promise.resolve();
    const seq = ++state.seq;
    state.loading.value = true;
    const request = (async () => {
      try {
        const result = await getPublishedComponentsApi({
          page: 1,
          pageSize: 100,
          type: category,
          status: 1,
          includeContent: category === 'composite' ? 1 : 0,
        });
        if (seq !== state.seq) return;
        state.list.value = result.list;
        state.loaded.value = true;
      } finally {
        if (seq === state.seq) {
          state.loading.value = false;
          state.request = null;
        }
      }
    })();
    state.request = request;
    return request;
  };

  /** 「存为组件」成功后调用：标记过期，下次挂载页签重新取 */
  const invalidate = () => {
    // 序号前进让在途请求的结果作废，否则它回来后又把刚失效的列表标成已加载
    state.seq += 1;
    state.request = null;
    state.loaded.value = false;
    state.loading.value = false;
  };

  return { list: state.list, loading: state.loading, loaded: state.loaded, load, invalidate };
}
