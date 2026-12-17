export interface PageElementNode {
  id: string;
  name: string;
  type: string;
  children?: PageElementNode[];
}

/** 目标元素树：先默认内容再各插槽内容，插槽分组不单独成节点（目标是元素，不是插槽） */
export function buildPageElementTree(nodes: unknown, elementsMap: Record<string, any> | undefined): PageElementNode[] {
  if (!Array.isArray(nodes)) return [];
  const result: PageElementNode[] = [];
  nodes.forEach((node: any) => {
    if (!node || typeof node !== 'object' || !node.id) return;
    const entry = elementsMap?.[node.id] || {};
    const children = [
      ...buildPageElementTree(node.elements, elementsMap),
      ...(Array.isArray(node.slots)
        ? node.slots.flatMap((slot: any) => buildPageElementTree(slot?.elements, elementsMap))
        : []),
    ];
    const item: PageElementNode = {
      id: String(node.id),
      name: String(entry.name ?? node.name ?? node.id),
      type: String(entry.type ?? node.type ?? ''),
    };
    if (children.length) item.children = children;
    result.push(item);
  });
  return result;
}
