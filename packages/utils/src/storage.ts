/**
 * 表达式用的只读存储读取器：表达式引擎只从 context 解析标识符，内置全局 storage 不可达，需宿主显式传入。
 * 只读（写存储属动作层副作用）；SSR / 无痕 / 被禁用时一律降级为 undefined。
 */

export interface StorageReader {
  getItem(key: string): string | undefined;
  /** getItem + JSON.parse；键不存在或内容不是合法 JSON 时返回 undefined（不抛） */
  json<T = any>(key: string): T | undefined;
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
  };
}

export const sessionStorageReader = createReader(() => (typeof sessionStorage !== 'undefined' ? sessionStorage : null));

export const localStorageReader = createReader(() => (typeof localStorage !== 'undefined' ? localStorage : null));
