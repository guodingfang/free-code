/**
 * 表达式用只读存储读取器；写存储属动作层副作用，SSR / 禁用时返回 undefined。
 */

export interface StorageReader {
  getItem(key: string): string | undefined;
  /** getItem + JSON.parse；键不存在或内容不是合法 JSON 时返回 undefined（不抛） */
  json<T = any>(key: string): T | undefined;
  /**
   * 自动读取：内容能解析成对象 / 数组就返回对象 / 数组，其余原样返回字符串。
   * 存储本身只能放字符串，写对象 / 数组时约定先 `JSON.stringify`，这里负责还原。
   */
  value(key: string): unknown;
  /**
   * 数组读成「分隔符拼接的文本」：JSON 数组按 separator 拼接，其余内容原样返回。
   *
   * 用独立方法而不是 `.value(k).join(',')`：后者在存储里不是数组时（旧数据是逗号串、空值、对象）
   * 会抛「调用非函数」，整个表达式落回原文，请求头就发出去一串 `{{ ... }}`。
   */
  list(key: string, separator?: string): string | undefined;
}

/** 按取用函数建一个读取器；pick 返回 null 表示当前环境不可用 */
function createReader(pick: () => Storage | null): StorageReader {
  const read = (key: string): string | null => {
    try {
      return pick()?.getItem(String(key)) ?? null;
    } catch {
      // 隐私模式 / 禁用 storage 时访问本身就会抛
      return null;
    }
  };
  return {
    getItem: (key) => read(key) ?? undefined,
    json: (key) => {
      const raw = read(key);
      if (raw == null) return undefined;
      try {
        return JSON.parse(raw);
      } catch {
        return undefined;
      }
    },
    value: (key) => {
      const raw = read(key);
      if (raw == null) return undefined;
      try {
        const parsed = JSON.parse(raw);
        // 只还原对象 / 数组：数字、布尔、`null` 这类原样保持字符串，避免把 token「1234」变成数值
        if (parsed !== null && typeof parsed === 'object') return parsed;
      } catch {
        /* 不是 JSON，按普通字符串返回 */
      }
      return raw;
    },
    list: (key, separator = ',') => {
      const raw = read(key);
      if (raw == null) return undefined;
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.map((item) => String(item)).join(separator);
      } catch {
        /* 不是 JSON，原样返回 */
      }
      return raw;
    },
  };
}

export const sessionStorageReader = createReader(() => (typeof sessionStorage !== 'undefined' ? sessionStorage : null));

export const localStorageReader = createReader(() => (typeof localStorage !== 'undefined' ? localStorage : null));

/**
 * 请求头只能发字符串：对象 / 数组按 JSON 文本发送，其余走 String。
 * 直接用 String(obj) 会发成 `[object Object]`，线上表现为「头带了但值不对」。
 */
export function headerText(value: unknown): string {
  if (value === undefined || value === null) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  return String(value);
}
