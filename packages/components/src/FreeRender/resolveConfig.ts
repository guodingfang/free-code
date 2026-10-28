import type { ComponentEntryType, ConfigType, ApiRef, PropBinding, DictEntry } from '@free-code/types';
import { isPropBinding } from '@free-code/types';
import { resolveExpressions } from '@free-code/utils';
import { buildExpressionContext, useDictStore } from '@free-code/store';
import { cloneDeep, get } from 'lodash-es';
import { applyTransforms } from './transform';
import { applyStructureScripts } from './structure';

interface DataStoreLike {
  states: Record<string, { data: any; loading: boolean; error: any; rawData: any }>;
  ensureLoaded: (id: string) => void;
}

/**
 * 对单个组件产出解析后的 config：声明式 api/dict 注入 → 表达式求值 → PropBinding 解析 → 结构脚本；
 * 纯函数，供 FreeRender / EditorFreeRender 在 computed 中调用。
 * ⚠️ config.api 注入会覆盖绑定到 `data` 属性的值，api 字段绑定请避开 `data`。
 */
export function resolveConfig(mapItem: ComponentEntryType | undefined, dataStore: DataStoreLike): ConfigType {
  if (!mapItem?.config) return {} as ConfigType;
  const config = cloneDeep(mapItem.config) as ConfigType;
  const apiRef = (config.api || {}) as ApiRef;
  const baseContext = buildExpressionContext(dataStore.states);
  // 需在激活 pinia 内调用
  const dictStore = useDictStore();

  if (apiRef.apiId) {
    const state = dataStore.states[apiRef.apiId];
    if (state) {
      const resolved = apiRef.sourceField ? get(state.data, apiRef.sourceField) : state.data;
      // 转换管道不改动 dataStore 原始数据
      config.props.data =
        Array.isArray(apiRef.transforms) && apiRef.transforms.length
          ? applyTransforms(resolved, apiRef.transforms, baseContext)
          : resolved;
      config.props.loading = state.loading;
      config.props.error = state.error;
    }
  } else if (apiRef.dictType) {
    const dictState = dictStore.dicts?.[apiRef.dictType];
    if (dictState) {
      const items: DictEntry[] = dictState.items || [];
      config.props.data = items.map((item) => ({ label: item.label, value: item.code }));
      config.props.loading = dictState.loading;
      config.props.error = dictState.error;
    }
  }

  // 脚本源码先摘出：脚本里可能出现 {{ }}，不能被表达式引擎求值
  const {
    columnsScript = '',
    gridsScript = '',
    columnsScriptEnabled,
    gridsScriptEnabled,
    ...propsWithoutScripts
  } = (config.props || {}) as Record<string, any>;

  // 顺序不可换：表达式 → 绑定解析 → 结构脚本（绑定结果不再二次求值）
  config.props = resolveExpressions(propsWithoutScripts, baseContext) as any;

  config.props = resolveBindingsDeep(config.props, baseContext, dictStore);

  applyStructureScripts(config, { columnsScript, gridsScript, columnsScriptEnabled, gridsScriptEnabled }, baseContext);

  return config;
}

/** 解析单个 PropBinding：var 取 context.vars，api 取 apis[apiId].data（含 path），dict 取 items 的 map/options */
export function resolveBindingValue(binding: PropBinding, context: Record<string, any>, dictStore: any): any {
  if (binding.__bind === 'var') {
    return context.vars?.[binding.varKey ?? ''];
  }
  if (binding.__bind === 'api') {
    if (!binding.apiId) return undefined;
    const state = context.apis?.[binding.apiId];
    if (!state) return undefined;
    return binding.path ? get(state.data, binding.path) : state.data;
  }
  if (binding.__bind === 'dict') {
    const state = dictStore.dicts?.[binding.dictType ?? ''];
    if (!state) return undefined;
    const items: DictEntry[] = state.items || [];
    if (binding.mode === 'map') {
      const map: Record<string, any> = {};
      items.forEach((item) => (map[item.code] = item.label));
      return map;
    }
    // options：value 取 item.code（字典项 code 为运行时取值）
    return items.map((item) => ({ label: item.label, value: item.code }));
  }
  return undefined;
}

export function resolveBindingsDeep(value: any, context: Record<string, any>, dictStore: any): any {
  if (isPropBinding(value)) return resolveBindingValue(value, context, dictStore);
  if (Array.isArray(value)) return value.map((item) => resolveBindingsDeep(item, context, dictStore));
  if (value && typeof value === 'object') {
    const result: Record<string, any> = {};
    Object.entries(value).forEach(([key, item]) => (result[key] = resolveBindingsDeep(item, context, dictStore)));
    return result;
  }
  return value;
}

export function collectApiIds(elements: any[], elementsMap: Record<string, ComponentEntryType>): Set<string> {
  const ids = new Set<string>();
  const walk = (list: any[]) => {
    list.forEach((element) => {
      const apiId = elementsMap[element.id]?.config?.api?.apiId;
      if (apiId) ids.add(apiId);
      if (element.elements?.length) walk(element.elements);
      element.slots?.forEach((slot: any) => slot.elements?.length && walk(slot.elements));
    });
  };
  walk(elements);
  return ids;
}

export function collectDictTypesFromProps(props: any): string[] {
  const result = new Set<string>();
  const walk = (value: any) => {
    if (isPropBinding(value)) {
      if (value.__bind === 'dict' && value.dictType) result.add(value.dictType);
      return;
    }
    if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === 'object') Object.values(value).forEach(walk);
  };
  walk(props);
  return [...result];
}

export function collectDictTypes(elements: any[], elementsMap: Record<string, ComponentEntryType>): Set<string> {
  const ids = new Set<string>();
  const walk = (list: any[]) => {
    list.forEach((element) => {
      const config = elementsMap[element.id]?.config;
      collectDictTypesFromProps(config?.props).forEach((dictType) => ids.add(dictType));
      if (config?.api?.dictType) ids.add(config.api.dictType);
      if (element.elements?.length) walk(element.elements);
      element.slots?.forEach((slot: any) => slot.elements?.length && walk(slot.elements));
    });
  };
  walk(elements);
  return ids;
}
