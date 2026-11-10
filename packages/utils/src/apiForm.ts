import type { ApiDefinition } from '@free-code/types';

export type ApiResultMapping = NonNullable<ApiDefinition['result']>;

export const API_METHODS = ['GET', 'POST', 'PUT', 'DELETE'] as const;

export type ApiMethod = (typeof API_METHODS)[number];

/** 大小写容错：模块导入的 method 可能是小写。 */
export const isBodyMethod = (method?: string): boolean =>
  ['POST', 'PUT', 'DELETE'].includes((method || '').toUpperCase());

export interface HeaderRow {
  key: string;
  value: string;
}

export const headerRowsFromRecord = (headers?: Record<string, string> | null): HeaderRow[] =>
  Object.entries(headers || {}).map(([key, value]) => ({ key, value }));

export const headerRowsToRecord = (rows: HeaderRow[]): Record<string, string> => {
  const headers: Record<string, string> = {};
  rows.forEach((headerRow) => {
    if (headerRow.key.trim()) headers[headerRow.key.trim()] = headerRow.value;
  });
  return headers;
};

/** 表单里全部按字符串编辑，保存时再转数字。 */
export interface ApiResultMappingModel {
  code: string;
  codeValue: string;
  data: string;
  msg: string;
}

export const apiResultMappingToModel = (result?: Partial<ApiResultMapping> | null): ApiResultMappingModel => ({
  code: result?.code ?? 'code',
  codeValue: result?.codeValue != null ? String(result.codeValue) : '0',
  data: result?.data ?? 'data',
  msg: result?.msg ?? 'msg',
});

/** trim 只给管理端数据源弹窗用，编辑器的接口弹窗保留用户输入的空白。 */
export const apiResultMappingFromModel = (
  model: ApiResultMappingModel,
  options: { trim?: boolean } = {},
): ApiResultMapping => {
  const read = (value: string) => (options.trim ? value.trim() : value);
  const codeValue = read(model.codeValue);
  return {
    code: read(model.code) || 'code',
    codeValue: codeValue ? Number(codeValue) : 0,
    data: read(model.data) || 'data',
    msg: read(model.msg) || 'msg',
  };
};
