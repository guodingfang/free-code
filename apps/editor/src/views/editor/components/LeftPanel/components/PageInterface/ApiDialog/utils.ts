import type { ApiSourceType } from '@free-code/types';

export const clone = <T>(value: T): T => (value == null ? value : JSON.parse(JSON.stringify(value)));

export const parseJson = (text: string): any => {
  if (!text.trim()) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

/** body 型请求方法（运行时 POST/PUT/DELETE 默认把动态参数放 body）；大小写容错，兼容模块导入的小写 method */
export const isBodyRequestMethod = (method: string) => ['POST', 'PUT', 'DELETE'].includes((method || '').toUpperCase());

/** 非 api 类型的数据内容分区说明 */
export const sourceTypeContentHint = (sourceType: ApiSourceType): string => {
  switch (sourceType) {
    case 'static':
      return '静态 JSON，运行时直接作为数据返回';
    case 'expression':
      return '运行期对表达式求值，可引用页面变量与其它数据源';
    case 'database':
      return '数据库连接与查询语句，由后端执行';
    default:
      return '';
  }
};
