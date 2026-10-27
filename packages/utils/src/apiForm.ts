import type { ApiDefinition } from '@free-code/types';

/** 响应包络映射（ApiDefinition.result 的形状） */
export type ApiResultMapping = NonNullable<ApiDefinition['result']>;

/** 请求方法（顺序与既有下拉一致） */
export const API_METHODS = ['GET', 'POST', 'PUT', 'DELETE'] as const;

export type ApiMethod = (typeof API_METHODS)[number];

/** body 型请求方法：运行时把动态参数放 body；大小写容错，兼容模块导入的小写 method */
export const isBodyMethod = (method?: string): boolean =>
  ['POST', 'PUT', 'DELETE'].includes((method || '').toUpperCase());

/** 请求头行编辑模型 */
export interface HeaderRow {
  key: string;
  value: string;
}

/** Record → 行模型（保持插入顺序） */
export const headerRowsFromRecord = (headers?: Record<string, string> | null): HeaderRow[] =>
  Object.entries(headers || {}).map(([key, value]) => ({ key, value }));

/** 行模型 → Record：跳过空 key，key 去首尾空格 */
export const headerRowsToRecord = (rows: HeaderRow[]): Record<string, string> => {
  const headers: Record<string, string> = {};
  rows.forEach((headerRow) => {
    if (headerRow.key.trim()) headers[headerRow.key.trim()] = headerRow.value;
  });
  return headers;
};

/** 结果映射的表单模型（全部以字符串编辑，保存时再转数字） */
export interface ApiResultMappingModel {
  code: string;
  codeValue: string;
  data: string;
  msg: string;
}

/** 现有结果映射 → 表单模型，缺省值与原弹窗一致 */
export const apiResultMappingToModel = (result?: Partial<ApiResultMapping> | null): ApiResultMappingModel => ({
  code: result?.code ?? 'code',
  codeValue: result?.codeValue != null ? String(result.codeValue) : '0',
  data: result?.data ?? 'data',
  msg: result?.msg ?? 'msg',
});

/**
 * 表单模型 → 结果映射。
 * trim：是否先去首尾空格（管理端数据源弹窗沿用旧行为，编辑器接口弹窗不去空格）。
 */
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
