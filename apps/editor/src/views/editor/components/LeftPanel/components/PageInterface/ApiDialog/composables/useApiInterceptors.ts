import { computed, ref, type ComputedRef, type Ref } from 'vue';
import { useDataStore, usePageStore } from '@free-code/store';
import { countAll, varExpr, type ContextCandidate } from '@free-code/ui/interceptor';
import type { AfterRequestRule, ApiDefinition, RequestInterceptors } from '@free-code/types';
import { clone } from '../utils';

export interface ApiInterceptorApi {
  isReference: ComputedRef<boolean>;
  isSnapshot: ComputedRef<boolean>;
  moduleInterceptors: ComputedRef<RequestInterceptors | null>;
  pageInterceptors: ComputedRef<RequestInterceptors | null>;
  interfaceInterceptors: ComputedRef<RequestInterceptors | null>;
  moduleL1Hint: ComputedRef<string>;
  interceptorContextCandidates: ComputedRef<ContextCandidate[]>;
  interceptorRuleCount: ComputedRef<number>;
  interceptorsDraft: Ref<RequestInterceptors | null>;
  overlayAfterDraft: Ref<AfterRequestRule[] | null>;
  overlayModel: ComputedRef<RequestInterceptors | null>;
  resetInterceptors: () => void;
  refreshModuleL1: () => void;
  setInterceptors: (value: RequestInterceptors | null) => void;
  setOverlay: (value: RequestInterceptors | null) => void;
}

/** 模块 L1 / 页面 L2 / 接口 L3 的三层拦截器草稿与展示 */
export function useApiInterceptors(options: { data: () => ApiDefinition | null }): ApiInterceptorApi {
  const pageStore = usePageStore();
  const dataStore = useDataStore();

  /** 本接口前置/后置拦截器草稿（仅 api + 非 reference 编辑；reference 模块权威只读不落草稿） */
  const interceptorsDraft = ref<RequestInterceptors | null>(null);
  /** reference 页面本地「追加后置」草稿（after 规则数组；随页面保留、不上传模块） */
  const overlayAfterDraft = ref<AfterRequestRule[] | null>(null);

  /** reference：wire 字段（含 interceptors）归属模块，页面只读；仅契约 + 追加后置按页面维护 */
  const isReference = computed(() => {
    const data = options.data();
    return data?.source?.mode === 'reference' && !!data?.source?.moduleId;
  });
  /** snapshot：从模块导入的副本，与模块断开、L3 拦截器等字段按本页维护（可改） */
  const isSnapshot = computed(() => options.data()?.source?.mode === 'snapshot');

  /**
   * L1 的归属模块：reference 数据源用它自己的模块；自建接口用页面的归属模块
   * （模块上下文统一来自 `GET /modules/detail`，页面详情不再带模块数据）。
   */
  const moduleScopeId = computed(() => {
    if (isReference.value) return String((options.data()!.source as any).moduleId);
    return pageStore.moduleId ? String(pageStore.moduleId) : '';
  });

  /** L1 模块拦截器（模块顶层单个 Object，不区分环境）；没有模块上下文时为 null */
  const moduleInterceptors = computed<RequestInterceptors | null>(() => {
    if (!moduleScopeId.value) return null;
    return dataStore.moduleInterceptors[moduleScopeId.value] ?? {};
  });

  /** L1 归属说明：页面模块的 L1 对本页所有接口生效；引用了别的模块的数据源只对它自己生效 */
  const moduleL1Hint = computed(() => {
    if (isReference.value && moduleScopeId.value !== String(pageStore.moduleId ?? '')) {
      return '来自该数据源所属模块的配置，仅对本数据源生效';
    }
    return pageStore.moduleName
      ? `来自模块「${pageStore.moduleName}」的配置，对本页所有接口生效`
      : '来自页面归属模块的配置，对本页所有接口生效';
  });

  /** L2 页面全局拦截器（始终有槽位，可能为空） */
  const pageInterceptors = computed<RequestInterceptors | null>(() => pageStore.config?.props?.interceptors ?? {});

  /** L3 接口拦截器（reference 时=模块快照只读；非 reference=编辑草稿实时） */
  const interfaceInterceptors = computed<RequestInterceptors | null>(() =>
    isReference.value ? (options.data()?.interceptors ?? {}) : (interceptorsDraft.value ?? {}),
  );

  /**
   * 拦截器规则表单「可用变量」面板的页面级候选（vars / apis）。
   * 静态候选（env / data / raw / row / index / sessionStorage / localStorage）由 ui 包自带，
   * 这里只补需要 pageStore 才拿得到的那部分。
   * 命名规则与 EventActionDialog 的变量选择器一致：中文/特殊字符名走括号下标，避免 vars.2 被当成小数。
   */
  const interceptorContextCandidates = computed<ContextCandidate[]>(() => {
    const list: ContextCandidate[] = [];
    (pageStore.variables || []).forEach((variable) => {
      list.push({ label: variable.name, expr: varExpr(variable.name), group: '全局变量' });
    });
    Object.keys(pageStore.apis || {}).forEach((apiId) => {
      list.push({ label: apiId, expr: `{{ apis.${apiId}.data }}`, group: '数据源' });
    });
    return list;
  });

  /** 本页追加后置：编辑器按 { after } 绑定；转存回纯 after 数组草稿 */
  const overlayModel = computed<RequestInterceptors | null>(() =>
    overlayAfterDraft.value?.length ? { after: overlayAfterDraft.value } : null,
  );
  const setOverlay = (value: RequestInterceptors | null) => {
    overlayAfterDraft.value = value?.after?.length ? clone(value.after) : null;
  };

  const interceptorRuleCount = computed(
    () => countAll(interfaceInterceptors.value) + (isReference.value ? countAll(overlayModel.value) : 0),
  );

  const resetInterceptors = () => {
    const data = options.data();
    interceptorsDraft.value = data?.interceptors ? clone(data.interceptors) : null;
    overlayAfterDraft.value = data?.interceptorAfter ? clone(data.interceptorAfter) : null;
  };

  /** 打开接口时拉一次模块详情：admin 里刚改的 L1 / 环境配置不用整页刷新就能看到 */
  const refreshModuleL1 = () => {
    if (!moduleScopeId.value) return;
    void pageStore.refreshModuleContext(moduleScopeId.value);
  };

  const setInterceptors = (value: RequestInterceptors | null) => {
    interceptorsDraft.value = value;
  };

  return {
    isReference,
    isSnapshot,
    moduleInterceptors,
    pageInterceptors,
    interfaceInterceptors,
    moduleL1Hint,
    interceptorContextCandidates,
    interceptorRuleCount,
    interceptorsDraft,
    overlayAfterDraft,
    overlayModel,
    resetInterceptors,
    refreshModuleL1,
    setInterceptors,
    setOverlay,
  };
}
