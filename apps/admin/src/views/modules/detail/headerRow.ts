import type { StorageRef, ValueSource } from '@free-code/ui';

/**
 * 模块环境请求头的表单态。值类型与拦截器「值类型」同一套（常量 / 表达式 / 存储），
 * 落盘仍是 `Record<string, string>`：存储读法序列化成 `{{ sessionStorage.getItem("k") }}`。
 */
export interface EnvHeaderRow {
  key: string;
  source: ValueSource;
  /** 常量 / 表达式模式的文本；存储模式由 storage 派生，切换值类型时要跟着刷新 */
  value: string;
  storage: StorageRef;
}

/** 与 `@free-code/ui` 的 `storageExpr` / `parseStorageExpr` 同一形状，落盘文本两边可互读 */
const STORAGE_EXPR_RE =
  /^\{\{\s*(sessionStorage|localStorage)\.(getItem|json|value)\(\s*("(?:[^"\\]|\\.)*")\s*\)\s*\}\}$/;
/** `.list(k)` / `.list(k, ",")`：数组拼接读取（等价于「自动 + 拼接符」） */
const STORAGE_LIST_EXPR_RE =
  /^\{\{\s*(sessionStorage|localStorage)\.list\(\s*("(?:[^"\\]|\\.)*")\s*(?:,\s*("(?:[^"\\]|\\.)*")\s*)?\)\s*\}\}$/;
const METHOD_MODE: Record<string, StorageRef['mode']> = { getItem: 'text', json: 'json', value: 'auto' };

export function freshHeaderStorage(): StorageRef {
  return { kind: 'sessionStorage', key: '', mode: 'auto' };
}

export function blankHeaderRow(): EnvHeaderRow {
  return { key: '', source: 'const', value: '', storage: freshHeaderStorage() };
}

/** 存储控件 → 表达式文本；key 为空落空串（与拦截器一致，不写半截表达式） */
export function storageTextOf(ref: StorageRef): string {
  if (!ref.key.trim()) return '';
  if (ref.mode === 'list') {
    const separator = ref.join ?? ',';
    return `{{ ${ref.kind}.list(${JSON.stringify(ref.key)}, ${JSON.stringify(separator)}) }}`;
  }
  const method = ref.mode === 'text' ? 'getItem' : ref.mode === 'json' ? 'json' : 'value';
  return `{{ ${ref.kind}.${method}(${JSON.stringify(ref.key)}) }}`;
}

/** 落盘文本 → 表单行：能反解成存储读法的走存储，其余含 `{{ }}` 的算表达式，最后按常量 */
export function headerRowOf(key: string, value: unknown): EnvHeaderRow {
  const text = typeof value === 'string' ? value : String(value ?? '');
  const storage = parseStorageText(text);
  if (storage) return { key, source: 'storage', value: text, storage };
  return { key, source: text.includes('{{') ? 'expr' : 'const', value: text, storage: freshHeaderStorage() };
}

/** 表单行 → 落盘文本；存储模式永远以控件为准，避免文本与控件各说一份 */
export function headerValueOf(row: EnvHeaderRow): string {
  return row.source === 'storage' ? storageTextOf(row.storage) : row.value;
}

function parseStorageText(text: string): StorageRef | null {
  const trimmed = (text ?? '').trim();
  try {
    const listHit = STORAGE_LIST_EXPR_RE.exec(trimmed);
    if (listHit) {
      return {
        kind: listHit[1] as StorageRef['kind'],
        mode: 'list',
        key: JSON.parse(listHit[2]),
        join: listHit[3] ? JSON.parse(listHit[3]) : ',',
      };
    }
    const hit = STORAGE_EXPR_RE.exec(trimmed);
    if (!hit) return null;
    return { kind: hit[1] as StorageRef['kind'], mode: METHOD_MODE[hit[2]] ?? 'auto', key: JSON.parse(hit[3]) };
  } catch {
    return null;
  }
}

/** 深拷贝请求头行：跨环境导入后继续编辑不能改到来源环境 */
export function cloneHeaderRows(rows: EnvHeaderRow[]): EnvHeaderRow[] {
  return rows.map((row) => ({
    key: row.key,
    source: row.source,
    value: row.value,
    storage: { ...row.storage },
  }));
}

const sameRow = (left: EnvHeaderRow, right: EnvHeaderRow): boolean =>
  left.key === right.key &&
  left.source === right.source &&
  left.value === right.value &&
  left.storage.kind === right.storage.kind &&
  left.storage.key === right.storage.key &&
  left.storage.mode === right.storage.mode;

/** 两组请求头是否等价（导入前用来判断「有没有变化」） */
export function headerRowsEqual(left: EnvHeaderRow[], right: EnvHeaderRow[]): boolean {
  if (left.length !== right.length) return false;
  return left.every((row, index) => sameRow(row, right[index]));
}
