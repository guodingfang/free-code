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

/**
 * Mock 数据草稿的校验：返回错误文案，无错返回 null。
 * - 开启「使用 Mock 数据」但 JSON 为空 = 错（否则运行时没有数据可回退）
 * - 填了内容但不是合法 JSON = 错（否则会以字符串原样落库）
 */
export const mockDataError = (useMock: boolean, text: string): string | null => {
  if (!text.trim()) return useMock ? '已开启「使用 Mock 数据」，请填写 Mock JSON 或关闭开关' : null;
  try {
    JSON.parse(text);
    return null;
  } catch (error) {
    return `JSON 格式有误：${(error as Error).message}`;
  }
};

/** 格式化 Mock JSON；非法时原样返回（错误由 mockDataError 提示） */
export const formatMockJson = (text: string): string => {
  if (!text.trim()) return text;
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
};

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
