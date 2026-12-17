import type { ComponentEntryType, ConfigType, ApiRef, PropBinding, DictEntry } from '@free-code/types';
import { isPropBinding } from '@free-code/types';
import { applyChartView, applyColumnView, resolveExpressions } from '@free-code/utils';
import { applyListView, listKeysOf, ORDERABLE_LISTS } from '@free-code/types';
import { buildExpressionContext, useDictStore } from '@free-code/store';
import { cloneDeep, get } from 'lodash-es';
import { applyTransforms } from './transform';
import { applyStructureScripts } from './structure';

interface DataStoreLike {
  states: Record<string, { data: any; loading: boolean; error: any; rawData: any }>;
  ensureLoaded: (id: string) => void;
}

/**
 * config 解析：api/dict 注入 → 表达式 → PropBinding → 结构脚本；api 注入会覆盖 `data`。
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

  /**
   * 动作定义不能参与组件级表达式求值。
   *
   * `setVariable` 的 `value` 写的是 `{{ $event.row.xxx }}`，`$event` 只在动作执行时才有；
   * 组件渲染阶段求值会得到 undefined，而表达式引擎对「根变量不存在」是**静默返回 undefined**
   * （不抛错、不回落原值），于是 `value` 被抹掉——表现就是「配了动作、跑起来参数没了」。
   * 动作由 dispatcher 在执行时求值，这里整块摘出去、原样放回。
   */
  const { actionButtons, ...propsWithoutActions } = propsWithoutScripts as Record<string, any>;
  /** 这些列字段里含运行时才有的 $event，配置阶段求值会把参数抹掉，原样摘出后再贴回 */
  const protectedColumnKeys = ['actionButtons', 'switchArgs', 'switchActions'];
  const stripColumnRuntimeFields = (column: any) => {
    if (!column || typeof column !== 'object') return column;
    const rest = { ...column };
    protectedColumnKeys.forEach((key) => {
      if (rest[key] !== undefined) delete rest[key];
    });
    return rest;
  };
  const columnsWithActions = Array.isArray(propsWithoutActions.columns)
    ? propsWithoutActions.columns.map(stripColumnRuntimeFields)
    : propsWithoutActions.columns;

  // 顺序不可换：表达式 → 绑定解析 → 结构脚本（绑定结果不再二次求值）
  config.props = resolveExpressions({ ...propsWithoutActions, columns: columnsWithActions }, baseContext) as any;

  // 把动作 / 运行时列字段原样贴回（按列顺序对齐）
  if (Array.isArray(config.props.columns)) {
    (propsWithoutScripts as any).columns?.forEach((column: any, index: number) => {
      if (!column || typeof column !== 'object') return;
      const target = (config.props.columns as any[])[index];
      if (!target) return;
      protectedColumnKeys.forEach((key) => {
        if (column[key] !== undefined) target[key] = column[key];
      });
    });
  }
  if (actionButtons) (config.props as any).actionButtons = actionButtons;

  config.props = resolveBindingsDeep(config.props, baseContext, dictStore);

  applyStructureScripts(config, { columnsScript, gridsScript, columnsScriptEnabled, gridsScriptEnabled }, baseContext);

  // 展示覆盖必须落在结构脚本**之后**：脚本会整体替换 props.columns / props.grids，
  // 提前应用（改脚本输入）会被脚本产出覆盖掉 —— 这正是「开脚本就不能排序」的根因。
  const view = config.displayOverride;
  if (view) {
    if (view.table)
      config.props = { ...config.props, columns: applyColumnView((config.props as any)?.columns, view.table) };
    if (view.chart) config.props = { ...config.props, grids: applyChartView((config.props as any)?.grids, view.chart) };
    // 其余内部有序列表（数据项 / 描述条目 / 步骤…）：按键应用顺序与隐藏
    if (view.lists) {
      const defs = ORDERABLE_LISTS[mapItem?.type ?? ''] ?? [];
      defs.forEach((def) => {
        const listView = view.lists?.[def.key];
        const list = (config.props as any)?.[def.prop];
        if (!listView || !Array.isArray(list)) return;
        const keys = listKeysOf(def, config.props as any);
        config.props = { ...config.props, [def.prop]: applyListView(list, listView, keys) };
      });
    }
  }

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
