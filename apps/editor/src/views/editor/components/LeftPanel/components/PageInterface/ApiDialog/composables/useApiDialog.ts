import { computed, ref, watch } from 'vue';
import { useDataStore, usePageStore } from '@free-code/store';
import type { ApiDefinition } from '@free-code/types';
import type { ApiDialogApi, ApiDialogProps } from '../types';
import { clone, formatMockJson, mockDataError } from '../utils';
import { useApiForm } from './useApiForm';
import { useApiMountTree } from './useApiMountTree';
import { useApiSchemas } from './useApiSchemas';
import { useApiContract } from './useApiContract';
import { useApiInterceptors } from './useApiInterceptors';
import { useApiNavigation } from './useApiNavigation';
import { useApiVariableWrites } from './useApiVariableWrites';

type FormValidateRef = { validate: () => Promise<any> } | undefined;

/** update:modelValue 之外还要报「已保存」，调用方用它推进 AI 草稿队列 */
export interface ApiDialogEmit {
  (event: 'update:modelValue', value: boolean): void;
  (event: 'saved'): void;
}

/**
 * 数据源弹框的组合根：把表单 / 挂载树 / 分段 Schema / 契约 / 拦截器 / 变量写入各自的 composable
 * 组装成面板共享的一份状态与动作，并负责初始化与保存。
 */
export function useApiDialog(props: ApiDialogProps, emit: ApiDialogEmit): ApiDialogApi {
  const pageStore = usePageStore();
  const dataStore = useDataStore();

  const formRefCommon = ref<FormValidateRef>();
  const formRefRequest = ref<FormValidateRef>();
  const formRefResponse = ref<FormValidateRef>();
  const formRefExtra = ref<FormValidateRef>();

  /** 生效链预览默认收起 —— 配置主入口是同 Tab 内的内嵌规则列表 */
  const onionOpen = ref(false);
  /** 静态参数（原 Query / Body JSON）默认收起 —— 绝大多数接口只配请求参数 */
  const staticArgsOpen = ref(false);

  const formApi = useApiForm({ data: () => props.data });
  const mountTree = useApiMountTree({
    autoLoad: () => formApi.form.autoLoad,
    autoLoadElementId: () => formApi.form.autoLoadElementId,
  });
  const schemas = useApiSchemas({
    readonly: () => props.readonly,
    autoLoad: () => formApi.form.autoLoad,
    sourceType: () => formApi.form.sourceType,
    method: () => formApi.form.method,
    useMock: () => formApi.form.useMock,
  });
  const interceptors = useApiInterceptors({ data: () => props.data });
  const contract = useApiContract({
    // 草稿可能自带契约（AI 从样例推断出来的），初始化同一份来源
    data: () => props.data ?? props.draft ?? null,
    toDef: formApi.toDef,
    isBodyMethod: formApi.isBodyMethod,
  });
  const navigation = useApiNavigation({
    readonly: () => props.readonly,
    editableContract: () => props.editableContract,
    initialTab: () => props.initialTab,
    isEdit: () => formApi.isEdit.value,
    sourceType: () => formApi.form.sourceType,
    resultData: () => formApi.form.resultData,
    useMock: () => formApi.form.useMock,
    interceptorRuleCount: interceptors.interceptorRuleCount,
    contractFieldCount: contract.contractFieldCount,
  });
  const variableWrites = useApiVariableWrites({
    data: () => props.data,
    responseSample: () => contract.responseSample.value,
    writes: () => formApi.form.variableWrites,
  });

  // 草稿即真值：开关与 JSON 文本都由表单承载，保存时 toDef 统一落库；
  // 即时错误既给面板内联提示，也是保存前的拦截条件（非法 JSON 不落库）。
  const mockError = computed(() => mockDataError(formApi.form.useMock, formApi.form.mockDataText));
  /** 运行时已加载的数据（与 load 后写进 apiState.data 的同一份，已解信封、已过后置拦截器） */
  const mockLiveData = computed<any>(() => dataStore.states?.[formApi.form.id]?.data);
  const mockLiveAvailable = computed(() => mockLiveData.value !== undefined);

  const fillMockFromLive = () => {
    if (mockLiveData.value === undefined) return;
    formApi.form.mockDataText = JSON.stringify(mockLiveData.value, null, 2) ?? '';
  };
  const formatMock = () => {
    formApi.form.mockDataText = formatMockJson(formApi.form.mockDataText);
  };
  const clearMock = () => {
    formApi.form.mockDataText = '';
  };

  const init = () => {
    navigation.resetTab();
    // 草稿只预填、不当已有记录：保存后落到草稿自带的 id 上
    if (props.data) formApi.fillFromData(props.data);
    else if (props.draft) formApi.fillFromDraft(props.draft);
    else formApi.resetForCreate();
    contract.resetContract();
    interceptors.resetInterceptors();
    // 初始分区兜底：入参/出参等只对 api 存在；非 api 直接落到数据内容
    navigation.ensureTab();
  };

  watch(
    () => props.modelValue,
    (visible) => {
      if (!visible) return;
      init();
      interceptors.refreshModuleL1();
    },
  );

  const handleClose = () => emit('update:modelValue', false);

  const handleSave = async () => {
    // 校验不通过时展示错误并停留在弹框；各段失败时自动切到左侧对应分区，把红字露出来。
    const validate = async (formRef?: FormValidateRef, failTab?: string) => {
      try {
        await formRef?.validate();
      } catch {
        if (failTab) navigation.activeTab.value = failTab;
        throw new Error('invalid');
      }
    };
    try {
      // 基础信息现在也是左侧分区之一，校验失败时要切过去把红字露出来
      await validate(formRefCommon.value, 'basic');
      if (formApi.form.sourceType === 'api') {
        await validate(formRefRequest.value, 'request');
        await validate(formRefResponse.value, 'response');
      } else {
        await validate(formRefExtra.value, 'content');
      }
    } catch {
      return;
    }
    // Mock 草稿：非法 JSON / 开关开启但为空时不落库，切到 Mock 分区把内联错误露出来。
    // readonly（reference 只回写契约）走 clone 分支，不拿表单 mock 覆盖模块 wire。
    if (!props.readonly && formApi.form.sourceType === 'api' && mockError.value) {
      navigation.activeTab.value = 'mock';
      return;
    }
    const contractValue = contract.resolveContract();
    let definition: ApiDefinition;
    if (formApi.form.sourceType === 'api' && props.data?.source?.mode === 'reference') {
      // reference：入参/出参（wire）跟随模块，表单只读不可漂移——保存只回写页面契约 + 本页追加后置。
      // 以模块解析快照为底仅覆盖上述两项，避免重建丢 source 引用标记与模块 wire 扩展键
      //（env 地址 / headers / mockData 等），也避免误删模块侧刚更新的字段。
      definition = { ...clone(props.data), contract: contractValue };
      // overlay：页面本地「追加后置」；清空则移除旧键（overlay 被 _resolveReferences 保留、不走模块）
      if (interceptors.overlayAfterDraft.value?.length) {
        definition.interceptorAfter = clone(interceptors.overlayAfterDraft.value);
      } else delete definition.interceptorAfter;
    } else {
      definition = formApi.toDef();
      // 关键：handleSave 重建 definition，契约/拦截器必须显式带出（保存弹窗丢键修复）
      if (contractValue) definition.contract = contractValue;
      if (interceptors.interceptorsDraft.value) definition.interceptors = interceptors.interceptorsDraft.value;
      else delete definition.interceptors;
    }
    variableWrites.applyVariableWrites(definition);
    pageStore.upsertApi(definition);
    // saved 先于关闭：调用方据此推进 AI 草稿队列（取消不会触发）
    emit('saved');
    handleClose();
  };

  return {
    form: formApi.form,
    isEdit: formApi.isEdit,
    readonly: props.readonly,
    title: navigation.title,
    sections: navigation.sections,
    activeSection: navigation.activeSection,
    activeTab: navigation.activeTab,
    setActiveTab: navigation.setActiveTab,
    panelScrollRef: navigation.panelScrollRef,
    viewOnly: navigation.viewOnly,
    isReference: interceptors.isReference,
    isSnapshot: interceptors.isSnapshot,
    contractReadonly: navigation.contractReadonly,
    handleClose,
    handleSave,

    commonSchema: schemas.commonSchema,
    autoLoadElementTree: mountTree.autoLoadElementTree,
    autoLoadElementMissing: mountTree.autoLoadElementMissing,
    currentAutoLoadElementId: formApi.currentAutoLoadElementId,

    apiRequestSchema: schemas.apiRequestSchema,
    staticArgsSchema: schemas.staticArgsSchema,
    staticArgsOpen,
    isBodyMethod: schemas.isBodyMethod,
    setRequestArgs: (rows) => (formApi.form.requestArgs = rows),

    mockError,
    mockLiveAvailable,
    mockSample: mockLiveData,
    fillMockFromLive,
    formatMock,
    clearMock,

    apiResponseSchema: schemas.apiResponseSchema,
    variables: computed(() => pageStore.variables || []),
    sourceOptions: contract.sourceOptions,
    setVariableWrites: (rules) => (formApi.form.variableWrites = rules),

    onionOpen,
    moduleInterceptors: interceptors.moduleInterceptors,
    pageInterceptors: interceptors.pageInterceptors,
    interfaceInterceptors: interceptors.interfaceInterceptors,
    overlayAfterDraft: interceptors.overlayAfterDraft,
    overlayModel: interceptors.overlayModel,
    setOverlay: interceptors.setOverlay,
    setInterceptors: interceptors.setInterceptors,
    moduleL1Hint: interceptors.moduleL1Hint,
    interceptorContextCandidates: interceptors.interceptorContextCandidates,

    contractDraft: contract.contractDraft,
    responseSample: contract.responseSample,
    setContract: contract.setContract,
    inferSample: contract.inferSample,
    inferConsumed: contract.inferConsumed,
    clearContract: contract.clearContract,

    extraSchema: schemas.extraSchema,

    formRefCommon,
    formRefRequest,
    formRefResponse,
    formRefExtra,
  };
}
