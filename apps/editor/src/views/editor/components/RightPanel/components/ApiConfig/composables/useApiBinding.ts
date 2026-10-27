import { computed, watch, type ComputedRef } from 'vue';
import { get } from 'lodash-es';
import { resolveExpressions } from '@free-code/utils';
import { applyTransforms } from '@free-code/components';
import { buildExpressionContext, useDataStore, useDictStore, useEditorStore, usePageStore } from '@free-code/store';
import type { ApiDefinition, ApiRef, ApiTransform, PageDictRef } from '@free-code/types';
import type { SourceKind, StatusTone } from '../constants';

export interface ApiBindingApi {
  /** 绑定对象与可读名称 */
  sourceKind: ComputedRef<SourceKind>;
  selectValue: ComputedRef<string>;
  apis: ComputedRef<Record<string, ApiDefinition>>;
  pageDicts: ComputedRef<PageDictRef[]>;
  boundLabel: ComputedRef<string>;
  boundMeta: ComputedRef<string>;
  sourceField: ComputedRef<string>;
  /** 预览与状态 */
  transforms: ComputedRef<ApiTransform[]>;
  /** 选中元素上原始的转换规则数组（增删改直接原地修改） */
  selectedTransforms: ComputedRef<ApiTransform[] | undefined>;
  renderedData: ComputedRef<unknown>;
  rawData: ComputedRef<unknown>;
  /** 该接口在 dataStore 里有运行时状态（决定是否展示「原始数据」） */
  hasApiState: ComputedRef<boolean>;
  sourceKeys: ComputedRef<string[]>;
  status: ComputedRef<{ label: string; tone: StatusTone } | null>;
  /** 动作 */
  onSelectSource: (value: string) => void;
  onSourceField: (value: string) => void;
  commit: () => void;
  ensureApi: () => ApiRef | null;
}

/** 组件上的数据源绑定：API / 字典的统一选择、字段路径与时序（状态 + 预览数据） */
export function useApiBinding(): ApiBindingApi {
  const pageStore = usePageStore();
  const editorStore = useEditorStore();
  const dataStore = useDataStore();
  const dictStore = useDictStore();

  const selected = computed(() => editorStore.selectElementMap);
  const apiRef = computed<Partial<ApiRef>>(() => (selected.value?.config?.api as Partial<ApiRef>) || {});
  const apis = computed(() => pageStore.apis || {});
  const pageDicts = computed(() => pageStore.dicts || []);

  // 预加载页面字典到 dictStore（页面里新增的字典也要跟上）
  watch(pageDicts, (list) => list.forEach((dict) => dictStore.ensureLoaded(dict.dictType)), { immediate: true });

  // 当前选中类型
  const sourceKind = computed<SourceKind>(() => {
    if (apiRef.value.apiId) return 'api';
    if (apiRef.value.dictType) return 'dict';
    return 'none';
  });

  // 统一选择器的值：API 用 `api:${id}`，字典用 `dict:${dictType}`
  const selectValue = computed(() => {
    if (apiRef.value.apiId) return `api:${apiRef.value.apiId}`;
    if (apiRef.value.dictType) return `dict:${apiRef.value.dictType}`;
    return '';
  });

  const onSelectSource = (value: string) => {
    if (!value) {
      // 清除
      editorStore.editElementApi({ apiId: null, sourceField: '', transforms: undefined, dictType: undefined });
      return;
    }
    if (value.startsWith('api:')) {
      const id = value.slice(4);
      editorStore.editElementApi({
        apiId: id,
        sourceField: apiRef.value.sourceField || '',
        transforms: apiRef.value.transforms,
        dictType: undefined,
      });
    } else if (value.startsWith('dict:')) {
      const dictType = value.slice(5);
      editorStore.editElementApi({
        apiId: null,
        sourceField: '',
        transforms: undefined,
        dictType,
      });
    }
  };

  const onSourceField = (value: string) => {
    const item = selected.value;
    if (!item?.config) return;
    if (!item.config.api || typeof item.config.api !== 'object') {
      item.config.api = { apiId: null, sourceField: '' };
    }
    item.config.api.sourceField = value;
    editorStore.isUpdateToolbar = !editorStore.isUpdateToolbar;
  };

  /** 已绑定对象的可读名称 */
  const boundLabel = computed(() => {
    if (sourceKind.value === 'api') {
      const id = apiRef.value.apiId || '';
      return apis.value[id]?.name || id || '未命名接口';
    }
    if (sourceKind.value === 'dict') {
      const dictType = apiRef.value.dictType || '';
      const dict = pageDicts.value.find((item) => item.dictType === dictType);
      return dict?.dictTypeName || dictType;
    }
    return '';
  });

  const boundMeta = computed(() => {
    if (sourceKind.value === 'api') return `接口 · ${apiRef.value.apiId}`;
    if (sourceKind.value === 'dict') return `字典 · ${apiRef.value.dictType}`;
    return '';
  });

  // API 运行时状态
  const apiState = computed(() => {
    const id = apiRef.value.apiId;
    return id ? dataStore.states[id] : null;
  });

  // 字典运行时状态
  const dictState = computed(() => {
    const dictType = apiRef.value.dictType;
    return dictType ? dictStore.dicts?.[dictType] : null;
  });

  const transforms = computed<ApiTransform[]>(() => apiRef.value.transforms || []);

  /** 渲染数据预览 */
  const renderedData = computed(() => {
    if (sourceKind.value === 'api' && apiState.value) {
      const resolved = apiRef.value.sourceField
        ? get(apiState.value.data, apiRef.value.sourceField)
        : apiState.value.data;
      const context = buildExpressionContext(dataStore.states);
      const transformed =
        Array.isArray(apiRef.value.transforms) && apiRef.value.transforms.length
          ? applyTransforms(resolved, apiRef.value.transforms, context)
          : resolved;
      return resolveExpressions(transformed, context);
    }
    if (sourceKind.value === 'dict' && dictState.value) {
      const items = dictState.value.items || [];
      return items.map((item: any) => ({ label: item.label, value: item.code }));
    }
    return null;
  });

  const isLoading = computed(() => {
    if (sourceKind.value === 'api') return apiState.value?.loading;
    if (sourceKind.value === 'dict') return dictState.value?.loading;
    return false;
  });

  const hasError = computed(() => {
    if (sourceKind.value === 'api') return apiState.value?.error;
    if (sourceKind.value === 'dict') return dictState.value?.error;
    return false;
  });

  /** 顶部状态：加载中 / 失败 / 就绪 */
  const status = computed<{ label: string; tone: StatusTone } | null>(() => {
    if (sourceKind.value === 'none') return null;
    if (isLoading.value) return { label: '加载中', tone: 'warning' };
    if (hasError.value) return { label: '加载失败', tone: 'danger' };
    if (!renderedData.value) return { label: '暂无数据', tone: 'muted' };
    return { label: '已就绪', tone: 'success' };
  });

  /** 原始数据是对象时，顶层字段可以直接点选为 sourceField */
  const sourceKeys = computed<string[]>(() => {
    const data = apiState.value?.data;
    if (!data || typeof data !== 'object' || Array.isArray(data)) return [];
    return Object.keys(data).slice(0, 12);
  });

  const commit = () => {
    editorStore.isUpdateToolbar = !editorStore.isUpdateToolbar;
  };

  const ensureApi = (): ApiRef | null => {
    const item = selected.value;
    if (!item?.config) return null;
    if (!item.config.api || typeof item.config.api !== 'object') {
      item.config.api = { apiId: null, sourceField: '' };
    }
    return item.config.api;
  };

  return {
    sourceKind,
    selectValue,
    apis,
    pageDicts,
    boundLabel,
    boundMeta,
    sourceField: computed(() => apiRef.value.sourceField || ''),
    transforms,
    selectedTransforms: computed(() => selected.value?.config?.api?.transforms),
    renderedData,
    rawData: computed(() => apiState.value?.data),
    hasApiState: computed(() => !!apiState.value),
    sourceKeys,
    status,
    onSelectSource,
    onSourceField,
    commit,
    ensureApi,
  };
}
