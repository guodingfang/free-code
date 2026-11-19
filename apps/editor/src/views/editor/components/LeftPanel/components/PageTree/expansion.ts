export interface ExpandableNode {
  id: string;
  elements?: ExpandableNode[];
}

/**
 * 是否有「看得见的」展开节点：父节点收起时，子节点的展开 key 仍留在清单里（用于保留状态），
 * 但它已经不可见，不能算作「已展开」——否则工具栏的展开/收起开关会一直停在「收起」。
 */
export function hasVisibleExpandedNode(list: ExpandableNode[], expandedKeys: Iterable<string>): boolean {
  const keys = expandedKeys instanceof Set ? expandedKeys : new Set(expandedKeys);
  const walk = (nodes: ExpandableNode[], ancestorsExpanded: boolean): boolean =>
    nodes.some((node) => {
      const expanded = keys.has(node.id);
      if (!expanded) return false;
      if (ancestorsExpanded) return true;
      return walk(node.elements || [], true);
    });
  return walk(list, true);
}
