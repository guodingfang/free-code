/**
 * 列树的增删改查（多级表头编辑用）。
 *
 * 一律按**索引路径**操作（`[0, 2]` = 第 0 列的第 2 个子列），不用扁平下标：
 * 父子列混在一张扁平表里时下标会互相错位。所有函数都是纯函数（返回新数组，不改入参），
 * 便于直接喂给 `emit('update:modelValue', next)`。
 */

export type ColumnPath = number[];

function cloneShallow<T>(list: T[]): T[] {
  return list.map((item) => (item && typeof item === 'object' ? { ...(item as any) } : item));
}

/** 路径是否指向存在的列 */
export function hasColumnAt(columns: unknown, path: ColumnPath): boolean {
  let current: any = columns;
  let node: any = null;
  for (const index of path) {
    if (!Array.isArray(current)) return false;
    node = current[index];
    if (!node || typeof node !== 'object') return false;
    current = node.children;
  }
  return node !== null;
}

/**
 * 改一列：`patch` 支持多键（列类型要同时写 `type` / `renderKind`，分两次改会互相覆盖）。
 * 路径非法时原样返回。
 */
export function updateColumnAt<T>(columns: T[], path: ColumnPath, patch: Record<string, any>): T[] {
  if (!path.length) return columns;
  const [head, ...rest] = path;
  const next = cloneShallow(columns);
  const target = next[head];
  if (!target || typeof target !== 'object') return columns;
  if (!rest.length) {
    (next as any)[head] = { ...(target as any), ...patch };
    return next;
  }
  const children = (target as any).children;
  if (!Array.isArray(children)) return columns;
  (next as any)[head] = { ...(target as any), children: updateColumnAt(children, rest, patch) };
  return next;
}

/** 删一列（连同它的子树删掉） */
export function removeColumnAt<T>(columns: T[], path: ColumnPath): T[] {
  if (!path.length) return columns;
  const [head, ...rest] = path;
  const next = cloneShallow(columns);
  const target = next[head];
  if (!target || typeof target !== 'object') return columns;
  if (!rest.length) {
    next.splice(head, 1);
    return next;
  }
  const children = (target as any).children;
  if (!Array.isArray(children)) return columns;
  (next as any)[head] = { ...(target as any), children: removeColumnAt(children, rest) };
  return next;
}

/** 同级插入：`path` 的末位决定位置，其余是父路径 */
export function insertColumnAt<T>(columns: T[], path: ColumnPath, column: T): T[] {
  if (!path.length) return [...columns, column];
  const [head, ...rest] = path;
  const next = cloneShallow(columns);
  const target = next[head];
  if (!target || typeof target !== 'object') return columns;
  if (!rest.length) {
    next.splice(head, 0, column);
    return next;
  }
  const children = (target as any).children;
  if (!Array.isArray(children)) return columns;
  (next as any)[head] = { ...(target as any), children: insertColumnAt(children, rest, column) };
  return next;
}

/** 给某列追加一个子列；该列还没有 `children` 时顺手建出来 */
export function appendChildColumn<T>(columns: T[], path: ColumnPath, column: T): T[] {
  if (!path.length) return columns;
  const [head, ...rest] = path;
  const next = cloneShallow(columns);
  const target = next[head];
  if (!target || typeof target !== 'object') return columns;
  if (!rest.length) {
    const children = Array.isArray((target as any).children) ? (target as any).children : [];
    (next as any)[head] = { ...(target as any), children: [...children, column] };
    return next;
  }
  const children = (target as any).children;
  if (!Array.isArray(children)) return columns;
  (next as any)[head] = { ...(target as any), children: appendChildColumn(children, rest, column) };
  return next;
}

/**
 * 同层重排：只在 `path` 的父级内部移动，**不允许跨层级**。
 *
 * 跨层拖动（把子列拖成顶层列）语义不明确，且容易让人误操作把整棵子树搬走；
 * 要换层级就删除后在目标位置重新添加。
 */
export function reorderColumnAt<T>(columns: T[], path: ColumnPath, from: number, to: number): T[] {
  if (!path.length) return columns;
  const parentPath = path.slice(0, -1);
  const listAt = (list: T[]): T[] => {
    const next = cloneShallow(list);
    if (from < 0 || from >= next.length || to < 0 || to >= next.length) return list;
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    return next;
  };
  if (!parentPath.length) return listAt(columns);
  const [head, ...rest] = parentPath;
  const next = cloneShallow(columns);
  const target = next[head];
  if (!target || typeof target !== 'object') return columns;
  if (!rest.length) {
    const children = (target as any).children;
    if (!Array.isArray(children)) return columns;
    (next as any)[head] = { ...(target as any), children: listAt(children) };
    return next;
  }
  const children = (target as any).children;
  if (!Array.isArray(children)) return columns;
  (next as any)[head] = { ...(target as any), children: reorderColumnAt(children, rest, from, to) };
  return next;
}

/** 列的展示名：分组列没 field，只能靠标题 */
export function columnLabel(column: any): string {
  return String(column?.title ?? '').trim() || String(column?.field ?? '').trim() || '(未命名)';
}
