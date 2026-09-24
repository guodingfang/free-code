import type { ComItemType, ComponentType } from '@free-code/types';

/** 在 elements + slots 树中按 ID 查找节点 */
export function findNodeById(list: ComItemType[], id: string): ComItemType | null {
  for (const item of list) {
    if (item.id === id) return item;
    // 搜索 elements
    if (item.elements?.length) {
      const found = findNodeById(item.elements, id);
      if (found) return found;
    }
    // 搜索 slots
    if (item.slots) {
      for (const slot of item.slots) {
        if (slot.elements?.length) {
          const found = findNodeById(slot.elements, id);
          if (found) return found;
        }
      }
    }
  }
  return null;
}

/** 从 elements + slots 树中移除指定节点（及其子节点），自动清理空 entry，返回新列表 */
export function removeNodeFromTree(list: ComItemType[], id: string): ComItemType[] {
  return list.filter((item) => {
    if (item.id === id) return false;
    if (item.elements?.length) {
      item.elements = removeNodeFromTree(item.elements, id);
    }
    if (item.slots) {
      item.slots.forEach((slot) => {
        if (slot.elements?.length) {
          slot.elements = removeNodeFromTree(slot.elements, id);
        }
      });
      // 清理空 entry
      item.slots = item.slots.filter((slot) => slot.elements.length > 0);
      if (item.slots.length === 0) delete item.slots;
    }
    return true;
  });
}

/** 在 elements + slots 树中 sourceId 节点之后插入 newNode，返回是否成功 */
export function insertAfter(
  list: ComItemType[],
  sourceId: string,
  newNode: ComItemType,
): boolean {
  for (let index = 0; index < list.length; index++) {
    if (list[index].id === sourceId) {
      list.splice(index + 1, 0, newNode);
      return true;
    }
    if (list[index].elements?.length && insertAfter(list[index].elements, sourceId, newNode)) {
      return true;
    }
    const slots = list[index].slots;
    if (slots) {
      for (const slot of slots) {
        if (slot.elements?.length && insertAfter(slot.elements, sourceId, newNode)) {
          return true;
        }
      }
    }
  }
  return false;
}

/** 在 elements + slots 树中按 direction 上移(-1)/下移(1) 指定节点，返回是否成功 */
export function swapSibling(list: ComItemType[], id: string, direction: -1 | 1): boolean {
  for (let index = 0; index < list.length; index++) {
    if (list[index].id === id) {
      const swapIndex = index + direction;
      if (swapIndex < 0 || swapIndex >= list.length) return false;
      const item = list.splice(index, 1)[0];
      list.splice(swapIndex, 0, item);
      return true;
    }
    if (list[index].elements?.length && swapSibling(list[index].elements, id, direction)) {
      return true;
    }
    const slots = list[index].slots;
    if (slots) {
      for (const slot of slots) {
        if (slot.elements?.length && swapSibling(slot.elements, id, direction)) {
          return true;
        }
      }
    }
  }
  return false;
}

/** 从 elementsMap 中递归收集元素及其所有子孙的 ID（含 slots） */
export function collectDescendantIds(
  elementsMap: Record<string, ComponentType>,
  id: string,
): string[] {
  const item = elementsMap[id];
  if (!item) return [id];
  const childIds: string[] = [];

  // 收集 elements
  item.elements?.forEach((child) => {
    childIds.push(...collectDescendantIds(elementsMap, (child as ComponentType).id));
  });

  // 收集 slots
  item.slots?.forEach((slot) => {
    slot.elements?.forEach((child) => {
      childIds.push(...collectDescendantIds(elementsMap, (child as ComponentType).id));
    });
  });

  return [id, ...childIds];
}
