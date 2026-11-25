/**
 * 原地挪动数组元素：拖拽排序的公共搬运。
 *
 * 越界与同位置返回 false —— 调用方据此跳过 store 写入与历史快照，
 * 这样拖拽时的"原地悬停"不会产生无意义的撤销记录。
 */
export function moveItem<T>(list: T[], from: number, to: number): boolean {
  if (!Array.isArray(list)) return false;
  if (!Number.isInteger(from) || !Number.isInteger(to)) return false;
  if (from === to) return false;
  if (from < 0 || to < 0 || from >= list.length || to >= list.length) return false;
  const [moved] = list.splice(from, 1);
  list.splice(to, 0, moved);
  return true;
}
