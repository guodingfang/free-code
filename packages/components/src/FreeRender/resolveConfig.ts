import type { ComponentEntryType, ConfigType, ApiRef, PropBinding, DictEntry } from '@free-code/types';
import { isPropBinding } from '@free-code/types';
import { resolveExpressions } from '@free-code/utils';
import { buildExpressionContext, useDictStore } from '@free-code/store';
import { cloneDeep, get } from 'lodash-es';
import { applyTransforms } from './transform';
import { applyStructureScripts } from './structure';

/** resolveConfig 仅依赖 DataStore 的状态与幂等加载能力，用结构化类型解耦 */
interface DataStoreLike {
  states: Record<string, { data: any; loading: boolean; error: any; rawData: any }>;
  ensureLoaded: (id: string) => void;
}

/**
 * 对单个组件产出「解析后的 config」：
 * 1) 声明式绑定 config.api = { apiId, sourceField } → 注入 data / loading / error 到 props
 * 2) 表达式求值 props 中 "{{ … }}"（context 含 apis / vars）
 * 3) 属性绑定解析（P0 §2）：props 中的 PropBinding 描述符（字典/变量/数据源字段）→ 实际值
 * 4) 结构脚本（columnsScript / gridsScript）：按页面变量生成 columns / grids，失败回落可视化配置
 * 纯函数（无生命周期钩子），供 FreeRender / EditorFreeRender 在 computed 中调用以保持响应式。
 *
 * ⚠️ 已知限制：绑定到 `data` 属性的值会被 config.api 整组件注入覆盖（注入优先），
 * 因此 api 字段绑定请避开 `data` 属性（如 Select 选项可绑 formWrap.options）。
 */
export function resolveConfig(mapItem: ComponentEntryType | undefined, dataStore: DataStoreLike): ConfigType {
  if (!mapItem?.config) return {} as ConfigType;
  const config = cloneDeep(mapItem.config) as ConfigType;
  const apiRef = (config.api || {}) as ApiRef;
  // 表达式 context（含 apis / vars）供转换管道与 props 表达式求值共享
  const baseContext = buildExpressionContext(dataStore.states);
  // 字典运行时 store（与 buildExpressionContext 内部拉 useVariableStore 同款写法，需在激活 pinia 内调用）
  const dictStore = useDictStore();

  // —— 声明式数据注入（apiId 优先，dictType 兜底）——
  if (apiRef.apiId) {
    const state = dataStore.states[apiRef.apiId];
    if (state) {
      const resolved = apiRef.sourceField ? get(state.data, apiRef.sourceField) : state.data;
      // 数据转换管道：按声明顺序作用于 sourceField 提取后的数据，不改动 dataStore 原始数据
      config.props.data =
        Array.isArray(apiRef.transforms) && apiRef.transforms.length
          ? applyTransforms(resolved, apiRef.transforms, baseContext)
          : resolved;
      config.props.loading = state.loading;
      config.props.error = state.error;
    }
  } else if (apiRef.dictType) {
    // 字典数据源：从 dictStore 加载并转为 [{label, value}] 注入
    const dictState = dictStore.dicts?.[apiRef.dictType];
    if (dictState) {
      const items: DictEntry[] = dictState.items || [];
      config.props.data = items.map((item) => ({ label: item.label, value: item.code }));
      config.props.loading = dictState.loading;
      config.props.error = dictState.error;
    }
  }

  // —— 结构脚本源码与启停开关先摘出：脚本里可能出现 {{ }}，不能被表达式引擎求值；运行时也不残留 ——
  const {
    columnsScript = '',
    gridsScript = '',
    columnsScriptEnabled,
    gridsScriptEnabled,
    ...propsWithoutScripts
  } = (config.props || {}) as Record<string, any>;

  // —— 表达式求值（在声明式注入之后，避免覆盖已注入的 data/loading/error）——
  config.props = resolveExpressions(propsWithoutScripts, baseContext) as any;

  // —— 属性绑定解析（在表达式之后：描述符无 {{ }} 不受表达式遍历影响，解析结果不再二次求值）——
  config.props = resolveBindingsDeep(config.props, baseContext, dictStore);

  // —— 结构脚本：按页面变量生成 columns / grids（在数据注入与表达式之后、组件消费之前）——
  applyStructureScripts(config, { columnsScript, gridsScript, columnsScriptEnabled, gridsScriptEnabled }, baseContext);

  return config;
}

/**
 * 解析单个绑定描述符为实际值：
 * - var：context.vars[varKey]（页面变量 name 即 varKey，与 {{ vars.xxx }} 一致）
 * - api：get(context.apis[apiId].data, path)，未加载/不存在 → undefined（加载完成后 computed 重算）
 * - dict：dictStore.dicts[dictType].items → options([{label,value}]) 或 map({[code]:label})
 */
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
    // options：value 取 item.code（决策「字典项 code 为运行时取值」），label 负责展示
    return items.map((item) => ({ label: item.label, value: item.code }));
  }
  return undefined;
}

/** 深遍历解析 props 中所有 PropBinding 描述符（覆盖嵌套，如 formWrap.options） */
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

/** 收集组件树（elements + slots）中所有引用的 apiId */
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

/** 深扫单个 config.props 中引用的 dictType（覆盖嵌套，如 formWrap.options） */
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

/** 收集组件树（elements + slots）中所有引用的 dictType（含 props 绑定 + api.dictType） */
export function collectDictTypes(elements: any[], elementsMap: Record<string, ComponentEntryType>): Set<string> {
  const ids = new Set<string>();
  const walk = (list: any[]) => {
    list.forEach((element) => {
      const config = elementsMap[element.id]?.config;
      collectDictTypesFromProps(config?.props).forEach((dictType) => ids.add(dictType));
      // config.api.dictType 绑定
      if (config?.api?.dictType) ids.add(config.api.dictType);
      if (element.elements?.length) walk(element.elements);
      element.slots?.forEach((slot: any) => slot.elements?.length && walk(slot.elements));
    });
  };
  walk(elements);
  return ids;
}
