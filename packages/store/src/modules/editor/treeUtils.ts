import type { ComItemType, ComponentType } from '@free-code/types';

/** 在 elements 树中按 ID 查找节点 */
export function findNodeById(list: ComItemType[], id: string): ComItemType | null {
  for (const item of list) {
    if (item.id === id) return item;
    if (item.elements?.length) {
      const found = findNodeById(item.elements, id);
      if (found) return found;
    }
  }
  return null;
}

/** 从 elements 树中移除指定节点（及其子节点），返回新列表 */
export function removeNodeFromTree(list: ComItemType[], id: string): ComItemType[] {
  return list.filter((item) => {
    if (item.id === id) return false;
    if (item.elements?.length) {
      item.elements = removeNodeFromTree(item.elements, id);
    }
    return true;
  });
}

/** 在 elements 树中 sourceId 节点之后插入 newNode，返回是否成功 */
export function insertAfter(
  list: ComItemType[],
  sourceId: string,
  newNode: ComItemType,
): boolean {
  for (let i = 0; i < list.length; i++) {
    if (list[i].id === sourceId) {
      list.splice(i + 1, 0, newNode);
      return true;
    }
    if (list[i].elements?.length && insertAfter(list[i].elements, sourceId, newNode)) {
      return true;
    }
  }
  return false;
}

/** 在 elements 树中按 direction 上移(-1)/下移(1) 指定节点，返回是否成功 */
export function swapSibling(list: ComItemType[], id: string, direction: -1 | 1): boolean {
  for (let i = 0; i < list.length; i++) {
    if (list[i].id === id) {
      const swapIndex = i + direction;
      if (swapIndex < 0 || swapIndex >= list.length) return false;
      const item = list.splice(i, 1)[0];
      list.splice(swapIndex, 0, item);
      return true;
    }
    if (list[i].elements?.length && swapSibling(list[i].elements, id, direction)) {
      return true;
    }
  }
  return false;
}

/** 从 elementsMap 中递归收集元素及其所有子孙的 ID */
export function collectDescendantIds(
  elementsMap: Record<string, ComponentType>,
  id: string,
): string[] {
  const item = elementsMap[id];
  if (!item) return [id];
  const childIds =
    item.elements?.flatMap((child) => collectDescendantIds(elementsMap, (child as ComponentType).id)) ?? [];
  return [id, ...childIds];
}
