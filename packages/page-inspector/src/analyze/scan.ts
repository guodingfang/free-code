import type { ComItemType } from '@free-code/types';
import type { ElementNode, PageInspectorSnapshot, PageScanResult } from './types';

interface TreeChild {
  item: ComItemType;
  slot?: string;
}

/**
 * 以 `elements` 树为唯一结构来源做一次深度优先遍历：
 * - 结构（父子 / 插槽 / 深度）只从树拿；
 * - 身份（type / name）优先取 elementsMap 的条目，缺条目时回退到树节点上的快照字段；
 * - 顺带记录「树上有表里没有」「表里有树上没有」「同一 id 出现多次」三类结构问题。
 */
export function scanPage(snapshot: PageInspectorSnapshot): PageScanResult {
  const elementsMap = snapshot.elementsMap || {};
  const nodes: ElementNode[] = [];
  const nodeById = new Map<string, ElementNode>();
  const missingMapIds: string[] = [];
  const duplicateIds: string[] = [];
  const visited = new Set<string>();
  const rootIds: string[] = [];

  const collectChildren = (treeItem: ComItemType): TreeChild[] => {
    const children: TreeChild[] = [];
    (Array.isArray(treeItem.elements) ? treeItem.elements : []).forEach((child) => {
      if (child && typeof child.id === 'string') children.push({ item: child });
    });
    (Array.isArray(treeItem.slots) ? treeItem.slots : []).forEach((slotItem) => {
      if (!slotItem || !Array.isArray(slotItem.elements)) return;
      slotItem.elements.forEach((child) => {
        if (child && typeof child.id === 'string') children.push({ item: child, slot: slotItem.name });
      });
    });
    return children;
  };

  const walk = (treeItem: ComItemType, depth: number, parentId?: string, slot?: string) => {
    if (!treeItem || typeof treeItem.id !== 'string' || !treeItem.id) return;
    // 已访问过说明 id 重复或成环：只记录，不再往下走，避免死循环 / 重复计数
    if (visited.has(treeItem.id)) {
      if (!duplicateIds.includes(treeItem.id)) duplicateIds.push(treeItem.id);
      return;
    }
    visited.add(treeItem.id);

    const entry = elementsMap[treeItem.id];
    if (!entry) missingMapIds.push(treeItem.id);

    const children = collectChildren(treeItem);
    const node: ElementNode = {
      id: treeItem.id,
      type: entry?.type || treeItem.type || '',
      name: String(entry?.name ?? treeItem.name ?? entry?.type ?? treeItem.type ?? treeItem.id),
      depth,
      parentId,
      slot,
      childIds: children.map((child) => child.item.id),
      registered: !!entry,
    };
    nodes.push(node);
    nodeById.set(node.id, node);

    children.forEach((child) => walk(child.item, depth + 1, treeItem.id, child.slot));
  };

  (Array.isArray(snapshot.elements) ? snapshot.elements : []).forEach((treeItem) => {
    if (treeItem && typeof treeItem.id === 'string' && !rootIds.includes(treeItem.id)) rootIds.push(treeItem.id);
    walk(treeItem, 1);
  });

  const orphanMapIds = Object.keys(elementsMap).filter((id) => !visited.has(id));

  return { nodes, nodeById, rootIds, missingMapIds, orphanMapIds, duplicateIds };
}
