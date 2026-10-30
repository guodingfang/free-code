import { computed, reactive, ref, type ComputedRef, type Ref } from 'vue';
import { createId } from '@free-code/utils';
import { apiArgDefaultMode, apiArgsToRows, hasApiArgs, rowsToApiArgs } from '@/components/ApiArgsEditor';
import type { ApiDefinition } from '@free-code/types';
import type { ApiForm } from '../types';
import { createEmptyForm } from '../constants';
import { isBodyRequestMethod, parseJson } from '../utils';

export interface ApiFormApi {
  form: ApiForm;
  isEdit: Ref<boolean>;
  /** 当前挂载组件 id（空串 = 页面加载）：树选择清空时可能写 undefined，统一按空串处理 */
  currentAutoLoadElementId: ComputedRef<string>;
  fillFromData: (data: ApiDefinition) => void;
  /** AI 草稿预填：字段同编辑，语义仍是新增 */
  fillFromDraft: (draft: ApiDefinition) => void;
  resetForCreate: () => void;
  toDef: () => ApiDefinition;
  isBodyMethod: () => boolean;
}

/** 表单草稿：存量字段迁移、提交时重建 ApiDefinition（契约 / 拦截器由各自的 composable 负责） */
export function useApiForm(options: { data: () => ApiDefinition | null }): ApiFormApi {
  const form = reactive<ApiForm>(createEmptyForm());
  const isEdit = ref(false);

  const currentAutoLoadElementId = computed(() => (form.autoLoadElementId || '').trim());

  const isBodyMethod = () => isBodyRequestMethod(form.method);

  const fillFromData = (data: ApiDefinition) => {
    Object.assign(form, createEmptyForm(), {
      id: data.id,
      name: data.name,
      description: data.description || '',
      sourceType: data.sourceType,
      autoLoad: data.autoLoad,
      // 存量页面把参数存在 autoLoadParams：读出来继续编辑，保存时迁移到 requestArgs
      requestArgs: apiArgsToRows(data.requestArgs ?? data.autoLoadParams, apiArgDefaultMode(data.method || 'GET')),
      autoLoadElementId: data.autoLoadElementId || '',
      url: data.url || '',
      method: data.method || 'GET',
      params: data.params ? JSON.stringify(data.params, null, 2) : '',
      body: data.body != null ? JSON.stringify(data.body, null, 2) : '',
      useMock: data.useMock === true,
      mockDataText: data.mockData === undefined ? '' : (JSON.stringify(data.mockData, null, 2) ?? ''),
      resultCode: data.result?.code ?? 'code',
      resultCodeValue: String(data.result?.codeValue ?? 0),
      resultData: data.result?.data ?? 'data',
      resultMsg: data.result?.msg ?? 'msg',
      // 存量单变量写法（writeToVariable + variableName）读成一条「整体写入」规则，
      // 用户保存一次即迁移为 variableWrites
      variableWrites: data.variableWrites?.length
        ? data.variableWrites.map((rule) => ({ ...rule }))
        : data.writeToVariable && data.variableName?.trim()
          ? [{ variable: data.variableName.trim() }]
          : [],
      data: data.data != null ? JSON.stringify(data.data, null, 2) : '',
      expression: data.expression || '',
      connection: data.connection || '',
      sql: data.sql || '',
    });
    isEdit.value = true;
  };

  const resetForCreate = () => {
    Object.assign(form, createEmptyForm(), { id: createId('api', 6) });
    isEdit.value = false;
  };

  /** 草稿带自己的 id（调用方先 createId），保存时 upsert 到这条新记录上 */
  const fillFromDraft = (draft: ApiDefinition) => {
    fillFromData(draft);
    isEdit.value = false;
  };

  /** 由表单草稿构造 ApiDefinition（不含契约；契约由 contractDraft 独立带出） */
  const toDef = (): ApiDefinition => {
    const data = options.data();
    const definition: ApiDefinition = {
      id: form.id,
      name: form.name || form.id,
      description: form.description?.trim() || undefined,
      sourceType: form.sourceType,
      autoLoad: form.autoLoad,
    };
    // 快照的出处要留着：reference 走 clone 分支不到这里，而 snapshot 保存时若丢了
    // `source.mode='snapshot' / moduleId`，这条数据源就退化成普通自建接口，
    // 「从模块导入」的出处与后续按模块重置快照都无从判断。
    if (data?.source?.mode === 'snapshot') definition.source = data.source;
    // 自动加载挂载组件：对所有类型生效（关闭 autoLoad 时也保存，重新开启不丢）。
    // 空串 = 页面初始化后进入页面队列，不写字段。
    const autoLoadElementId = currentAutoLoadElementId.value;
    if (autoLoadElementId) definition.autoLoadElementId = autoLoadElementId;
    if (form.sourceType === 'api') {
      definition.url = form.url;
      definition.method = form.method;
      definition.params = parseJson(form.params);
      // body 只在 body 型方法下携带（与运行时 isBodyMethod 一致；GET 无 body 概念）
      if (isBodyMethod() && form.body.trim()) definition.body = parseJson(form.body);
      definition.result = {
        code: form.resultCode || 'code',
        codeValue: Number(form.resultCodeValue) || 0,
        data: form.resultData || 'data',
        msg: form.resultMsg || 'msg',
      };
      // Mock：开关只在开启时写字段（关闭即删除）；数据体始终从草稿重建，
      // 这样清空 mock 也能真正落库为空。
      if (form.useMock) definition.useMock = true;
      const mockData = parseJson(form.mockDataText);
      if (mockData !== undefined) definition.mockData = mockData;
      // 接口级请求参数：接口是唯一来源（自动加载 / 组件绑定 / 事件调用共用），
      // 与 autoLoad 开关无关，始终保存；清空即删除该字段。
      const requestArgs = rowsToApiArgs(form.requestArgs, apiArgDefaultMode(form.method));
      if (hasApiArgs(requestArgs)) definition.requestArgs = requestArgs;
    } else if (form.sourceType === 'static') {
      definition.data = parseJson(form.data);
    } else if (form.sourceType === 'expression') {
      definition.expression = form.expression;
    } else if (form.sourceType === 'database') {
      definition.connection = form.connection;
      definition.sql = form.sql;
    }
    return definition;
  };

  return {
    form,
    isEdit,
    currentAutoLoadElementId,
    fillFromData,
    fillFromDraft,
    resetForCreate,
    toDef,
    isBodyMethod,
  };
}
