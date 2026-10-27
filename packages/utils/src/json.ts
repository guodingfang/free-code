/**
 * JSON 读写通用工具。
 * 语义按现有调用点收敛：空文本读成 undefined、非法文本原样返回，
 * 写回时对象缩进 2 空格、字符串原样输出。
 */

/** 深拷贝 JSON 可序列化值；null / undefined 原样返回 */
export const cloneJson = <T>(value: T): T => (value == null ? value : (JSON.parse(JSON.stringify(value)) as T));

/** 宽松解析：空文本 → undefined；解析失败 → 原文本（保留用户输入，不吞内容） */
export const parseJsonLoose = (text: string): any => {
  if (!text || !text.trim()) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

/** 宽松序列化：空值 → 空文本；字符串原样输出；对象缩进 2 空格 */
export const stringifyJson = (value: any): string => {
  if (value === undefined || value === null || value === '') return '';
  try {
    return typeof value === 'string' ? value : JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
};
