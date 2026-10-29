/**
 * AI 结果的局部应用：只把选中元素的子树替换进当前页面，页面其他部分保持不动。
 *
 * 模型改的是「整页」（后端 page_modify 约定），但用户选中的是一个组件，
 * 应用时必须把改动收窄回选区，否则一次小调整会把并发编辑的其他区域一起覆盖。
 */
import type { ComItemType, ComponentEntryType } from '@free-code/types';
import { collectDescendantIds, findNodeById } from '@free-code/store/src/modules/editor/treeUtils';

export interface ScopedApplyInput {
  currentElements: ComItemType[];
  currentElementsMap: Record<string, ComponentEntryType>;
  incomingElements: ComItemType[];
  incomingElementsMap: Record<string, ComponentEntryType>;
  rootId: string;
}

export type ScopedApplyResult =
  | {
      ok: true;
      elements: ComItemType[];
      elementsMap: Record<string, ComponentEntryType>;
      removedIds: string[];
    }
  | { ok: false; message: string };

/** 在树里把 id 节点替换成 replacement，返回新树；找不到返回 null，路径外的节点保持原引用 */
function replaceNode(node: ComItemType, rootId: string, replacement: ComItemType): ComItemType | null {
  if (node.id === rootId) return replacement;

  let replaced = false;
  let elements = node.elements;
  if (elements?.length) {
    elements = elements.map((child) => {
      const next = replaceNode(child, rootId, replacement);
      if (!next) return child;
      replaced = true;
      return next;
    });
  }

  let slots = node.slots;
  if (slots?.length) {
    slots = slots.map((slot) => {
      let slotReplaced = false;
      const children = slot.elements.map((child) => {
        const next = replaceNode(child, rootId, replacement);
        if (!next) return child;
        slotReplaced = true;
        return next;
      });
      if (!slotReplaced) return slot;
      replaced = true;
      return { ...slot, elements: children };
    });
  }

  if (!replaced) return null;
  return { ...node, elements, slots };
}

/**
 * 只应用选中子树的改动：
 * - 树的挂载位置与父级沿用当前页面（模型可能顺手挪动选中组件，这里不允许）；
 * - 被替换掉的旧子孙从扁平表里删除，新增子孙写入；
 * - 选区外的元素即使模型改了也不写入。
 */
export function applyScopedPageSchema(input: ScopedApplyInput): ScopedApplyResult {
  const currentRoot = findNodeById(input.currentElements, input.rootId);
  if (!currentRoot) {
    return { ok: false, message: '选中组件已不在画布上，无法局部应用，请重新选择后再试' };
  }
  const incomingRoot = findNodeById(input.incomingElements, input.rootId);
  if (!incomingRoot) {
    return { ok: false, message: 'AI 结果里没有选中组件，无法局部应用' };
  }

  const replacement: ComItemType = { ...incomingRoot };
  if (currentRoot.parentId) replacement.parentId = currentRoot.parentId;
  else delete replacement.parentId;

  let replaced = false;
  const elements = input.currentElements.map((node) => {
    const next = replaceNode(node, input.rootId, replacement);
    if (!next) return node;
    replaced = true;
    return next;
  });
  if (!replaced) {
    return { ok: false, message: '选中组件已不在画布上，无法局部应用，请重新选择后再试' };
  }

  const currentIds = collectDescendantIds(input.currentElements, input.rootId);
  const incomingIds = new Set(collectDescendantIds(input.incomingElements, input.rootId));
  const elementsMap: Record<string, ComponentEntryType> = { ...input.currentElementsMap };
  const removedIds = currentIds.filter((id) => !incomingIds.has(id));
  removedIds.forEach((id) => {
    delete elementsMap[id];
  });
  incomingIds.forEach((id) => {
    const entry = input.incomingElementsMap[id];
    if (entry) elementsMap[id] = entry;
  });

  return { ok: true, elements, elementsMap, removedIds };
}
