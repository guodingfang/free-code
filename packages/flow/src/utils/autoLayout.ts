import type { FlowNode, FlowEdge } from '../types';

/**
 * 简单的水平自动布局
 * 从根节点（无入边）出发，按拓扑排序逐层排列
 */
export function autoLayout(nodes: FlowNode[], edges: FlowEdge[], options?: { gapX?: number; gapY?: number; startX?: number; startY?: number }) {
  const gapX = options?.gapX ?? 220;
  const gapY = options?.gapY ?? 120;
  const startX = options?.startX ?? 50;
  const startY = options?.startY ?? 100;

  // 找根节点（没有入边的节点）
  const targets = new Set(edges.map((edge) => edge.target));
  const roots = nodes.filter((node) => !targets.has(node.id));
  if (roots.length === 0 && nodes.length > 0) {
    // 全是环？用第一个节点当根
    roots.push(nodes[0]);
  }

  // BFS 分层
  const levels: FlowNode[][] = [];
  const visited = new Set<string>();
  let queue = [...roots];

  while (queue.length > 0) {
    const level: FlowNode[] = [];
    const nextQueue: FlowNode[] = [];

    for (const node of queue) {
      if (visited.has(node.id)) continue;
      visited.add(node.id);
      level.push(node);
      // 找出边目标
      const outEdges = edges.filter((edge) => edge.source === node.id);
      for (const edge of outEdges) {
        const targetNode = nodes.find((node) => node.id === edge.target);
        if (targetNode && !visited.has(targetNode.id)) {
          nextQueue.push(targetNode);
        }
      }
    }

    if (level.length > 0) levels.push(level);
    queue = nextQueue;
  }

  // 放置孤立节点
  const orphans = nodes.filter((node) => !visited.has(node.id));
  if (orphans.length > 0) levels.push(orphans);

  // 设置位置
  levels.forEach((level, column) => {
    const totalHeight = (level.length - 1) * gapY;
    const offsetY = startY - totalHeight / 2;
    level.forEach((node, row) => {
      node.position = {
        x: startX + column * gapX,
        y: offsetY + row * gapY,
      };
    });
  });
}
