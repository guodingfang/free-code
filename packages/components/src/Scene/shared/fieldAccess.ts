import { get } from 'lodash-es';

/** 按字段路径取值（支持 a.b / [0]）；无字段或取不到返回 undefined */
export const readField = (source: any, field?: string): any => (field ? get(source, field) : undefined);

/** 按字段路径取值并转字符串；无字段或空值（null / undefined）返回空串 */
export const readFieldText = (source: any, field?: string): string => {
  if (!field) return '';
  const value = get(source, field);
  return value === undefined || value === null ? '' : String(value);
};
