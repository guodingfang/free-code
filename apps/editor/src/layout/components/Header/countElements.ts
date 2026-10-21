import type { ComItemType } from '@free-code/types';

/** 递归统计组件树节点数（default 插槽 + 具名插槽） */
export const countElements = (nodes?: ComItemType[] | null): number =>
  (nodes || []).reduce(
    (total, node) =>
      total +
      1 +
      countElements(node.elements) +
      (node.slots || []).reduce((slotTotal, slot) => slotTotal + countElements(slot.elements), 0),
    0,
  );
