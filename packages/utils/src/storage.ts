/**
 * 表达式用的只读存储读取器。
 *
 * 形态对齐浏览器同名的 sessionStorage / localStorage，但**不是**真的全局对象 ——
 * 表达式引擎（./expression.ts）只从传入的 context 解析标识符，不触及全局作用域，
 * 所以内置的全局 sessionStorage 在表达式里永远不可达，必须由宿主显式放进 context
 * （见 `@free-code/store` 的 buildExpressionContext）。
 *
 * **只读**：刻意不暴露 setItem / removeItem。写存储是副作用，属动作层（事件动作 /
 * 变量 store）职责；放进表达式会让「求值」变成不可预期的事，同一个表达式求值两次结果不同。
 *
 * SSR、无痕模式、被策略禁用的环境下访问 storage 可能直接抛错，一律降级为 undefined。
 */

export interface StorageReader {
  /** 等价于浏览器 sessionStorage.getItem / localStorage.getItem；取不到返回 undefined */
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
