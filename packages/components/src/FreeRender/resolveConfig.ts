import type { ComponentType, ConfigType, ApiRef } from '@free-code/types';
import { resolveExpressions } from '@free-code/utils';
import { buildExpressionContext } from '@free-code/store';
import { cloneDeep, get } from 'lodash-es';
import { applyTransforms } from './transform';

/** resolveConfig 仅依赖 DataStore 的状态与幂等加载能力，用结构化类型解耦 */
interface DataStoreLike {
  states: Record<string, { data: any; loading: boolean; error: any; rawData: any }>;
  ensureLoaded: (id: string) => void;
}

/**
 * 对单个组件产出「解析后的 config」：
 * 1) 声明式绑定 config.api = { apiId, sourceField } → 注入 data / loading / error 到 props
 * 2) 表达式求值 props 中 "{{ … }}"（context 含 apis / vars）
 * 纯函数（无生命周期钩子），供 FreeRender / EditorFreeRender 在 computed 中调用以保持响应式。
 */
export function resolveConfig(mapItem: ComponentType | undefined, dataStore: DataStoreLike): ConfigType {
  if (!mapItem?.config) return {} as ConfigType;
  const cfg = cloneDeep(mapItem.config) as ConfigType;
  const apiRef = (cfg.api || {}) as ApiRef;
  // 表达式 context（含 apis / vars）供转换管道与 props 表达式求值共享
  const baseCtx = buildExpressionContext(dataStore.states);

  // —— 声明式数据注入 ——
  if (apiRef.apiId) {
    const st = dataStore.states[apiRef.apiId];
    if (st) {
      const resolved = apiRef.sourceField ? get(st.data, apiRef.sourceField) : st.data;
      // 数据转换管道：按声明顺序作用于 sourceField 提取后的数据，不改动 dataStore 原始数据
      cfg.props.data =
        Array.isArray(apiRef.transforms) && apiRef.transforms.length
          ? applyTransforms(resolved, apiRef.transforms, baseCtx)
          : resolved;
      cfg.props.loading = st.loading;
      cfg.props.error = st.error;
    }
  }

  // —— 表达式求值（在声明式注入之后，避免覆盖已注入的 data/loading/error）——
  cfg.props = resolveExpressions(cfg.props, baseCtx) as any;

  return cfg;
}

/** 收集组件树（elements + slots）中所有引用的 apiId */
export function collectApiIds(elements: any[], elementsMap: Record<string, ComponentType>): Set<string> {
  const ids = new Set<string>();
  const walk = (list: any[]) => {
    list.forEach((el) => {
      const apiId = elementsMap[el.id]?.config?.api?.apiId;
      if (apiId) ids.add(apiId);
      if (el.elements?.length) walk(el.elements);
      el.slots?.forEach((s: any) => s.elements?.length && walk(s.elements));
    });
  };
  walk(elements);
  return ids;
}
