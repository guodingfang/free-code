import type { DataSource, RequestInterceptors } from '@free-code/types';
import type { ModuleDataSourceDraft } from '@free-code/ai/drafts';
import {
  apiResultMappingFromModel,
  apiResultMappingToModel,
  headerRowsFromRecord,
  headerRowsToRecord,
  parseJsonLoose,
  stringifyJson,
} from '@free-code/utils';
import type { DataSourceForm } from './types';

export const createEmptyForm = (): DataSourceForm => {
  const result = apiResultMappingToModel();
  return {
    code: '',
    name: '',
    moduleIds: [],
    status: 'enabled',
    sourceType: 'api',
    autoLoad: true,
    description: '',
    url: '',
    method: 'GET',
    timeout: 10000,
    baseApi: '',
    testApi: '',
    preApi: '',
    prdApi: '',
    headerRows: [],
    paramsText: '',
    bodyText: '',
    mockDataText: '',
    resultCode: result.code,
    resultCodeValue: result.codeValue,
    resultData: result.data,
    resultMsg: result.msg,
    contract: null,
    dataText: '',
    expressionText: '',
    connection: '',
    sqlText: '',
  };
};

/** 打开弹窗时按 dataSource 生成表单（编辑填充 / 新建清空） */
export const formFromDataSource = (dataSource: DataSource | null): DataSourceForm => {
  const form = createEmptyForm();
  if (!dataSource) return form;
  const result = apiResultMappingToModel(dataSource.result);
  form.code = dataSource.code;
  form.name = dataSource.name;
  form.moduleIds = [...(dataSource.moduleIds || [])];
  form.status = dataSource.status;
  form.sourceType = dataSource.sourceType;
  form.autoLoad = dataSource.autoLoad ?? true;
  form.description = dataSource.description || '';
  form.url = dataSource.url || '';
  form.method = (dataSource.method as DataSourceForm['method']) || 'GET';
  form.timeout = dataSource.timeout;
  form.baseApi = dataSource.baseApi || '';
  // 历史数据把测试环境 URL 存在 stgApi；读时兼容，保存后收敛为 testApi
  form.testApi = dataSource.testApi || (dataSource as DataSource & { stgApi?: string }).stgApi || '';
  form.preApi = dataSource.preApi || '';
  form.prdApi = dataSource.prdApi || '';
  form.headerRows = headerRowsFromRecord(dataSource.headers);
  form.paramsText = stringifyJson(dataSource.params);
  form.bodyText = stringifyJson(dataSource.body);
  form.mockDataText = stringifyJson(dataSource.mockData);
  form.resultCode = result.code;
  form.resultCodeValue = result.codeValue;
  form.resultData = result.data;
  form.resultMsg = result.msg;
  form.contract = dataSource.contract ?? null;
  form.dataText = stringifyJson(dataSource.data);
  form.expressionText = dataSource.expression || '';
  form.connection = dataSource.connection || '';
  form.sqlText = dataSource.sql || '';
  return form;
};

/** 打开弹窗时按 AI 草稿生成表单（只用于新建；模块由用户选择，保存仍由用户确认） */
export const formFromDraft = (draft: ModuleDataSourceDraft): DataSourceForm => {
  const form = createEmptyForm();
  form.code = draft.code;
  form.name = draft.name;
  form.moduleIds = [];
  form.sourceType = draft.sourceType;
  form.autoLoad = draft.autoLoad;
  form.description = draft.description;
  form.url = draft.url;
  form.method = draft.method;
  form.paramsText = stringifyJson(draft.params);
  form.bodyText = stringifyJson(draft.body);
  form.mockDataText = stringifyJson(draft.mockData);
  form.resultCode = draft.result.code;
  form.resultCodeValue = draft.result.codeValue;
  form.resultData = draft.result.data;
  form.resultMsg = draft.result.msg;
  form.dataText = stringifyJson(draft.data);
  form.expressionText = draft.expression;
  form.connection = draft.connection;
  form.sqlText = draft.sql;
  return form;
};

/** 表单 → 保存载荷：只携带当前 sourceType 对应的字段 */
export const buildPayloadFromForm = (
  form: DataSourceForm,
  interceptorsDraft: RequestInterceptors | null,
  bodyMethod: boolean,
): Partial<DataSource> => {
  const payload: Partial<DataSource> = {
    code: form.code.trim(),
    name: form.name.trim(),
    moduleIds: [...form.moduleIds],
    status: form.status,
    sourceType: form.sourceType,
    autoLoad: form.autoLoad,
    description: form.description.trim(),
  };
  if (form.sourceType === 'api') {
    payload.url = form.url.trim() || undefined;
    payload.method = form.method;
    payload.timeout = form.timeout ?? undefined;
    payload.baseApi = form.baseApi.trim() || undefined;
    payload.testApi = form.testApi.trim() || undefined;
    payload.preApi = form.preApi.trim() || undefined;
    payload.prdApi = form.prdApi.trim() || undefined;
    payload.headers = headerRowsToRecord(form.headerRows);
    payload.params = parseJsonLoose(form.paramsText);
    // Body 只在 body 型方法下携带（与编辑器 ApiDialog 的 toDef 一致；GET 没有请求体概念）。
    // 留空 = 不落 body 键，避免把空字符串当成请求体送出去。
    if (bodyMethod && form.bodyText.trim()) payload.body = parseJsonLoose(form.bodyText);
    payload.mockData = parseJsonLoose(form.mockDataText);
    payload.result = apiResultMappingFromModel(
      {
        code: form.resultCode,
        codeValue: form.resultCodeValue,
        data: form.resultData,
        msg: form.resultMsg,
      },
      { trim: true },
    );
    // 拦截器：仅携带非空草稿（清空 → 不落键，避免编辑残留旧规则）
    if (interceptorsDraft) payload.interceptors = interceptorsDraft;
    // 契约：null 不送键（后端 update 对 null 视为不改），清空契约需要后端支持
    if (form.contract) payload.contract = form.contract;
  } else if (form.sourceType === 'static') {
    payload.data = parseJsonLoose(form.dataText);
  } else if (form.sourceType === 'expression') {
    payload.expression = form.expressionText.trim();
  } else if (form.sourceType === 'database') {
    payload.connection = form.connection.trim();
    payload.sql = form.sqlText.trim();
  }
  return payload;
};
