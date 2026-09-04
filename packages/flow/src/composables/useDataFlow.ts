import type { FlowNode, FlowEdge } from '../types';
import { useFlowEditor } from './useFlowEditor';

/** 数据管道编辑模式 */
export function useDataFlow() {
  const editor = useFlowEditor();

  function initFromApiRef(source: { apiId?: string; sourceField?: string; transforms?: any[]; sourceType?: string; sourceUrl?: string }) {
    const nodes: FlowNode[] = [];
    const edges: FlowEdge[] = [];
    const GAP_X = 220;
    const START_X = 50;
    const Y = 100;

    const sourceId = 'datasource';
    nodes.push({
      id: sourceId,
      type: 'dataSourceNode',
      position: { x: START_X, y: Y },
      data: {
        label: source.apiId || source.sourceUrl || '数据源',
        nodeType: 'dataSource',
        sourceType: source.sourceType || 'api',
        config: { sourceUrl: source.sourceUrl, apiId: source.apiId },
      },
    });

    let prevId = sourceId;

    (source.transforms || []).forEach((t: any, i: number) => {
      const tId = `transform_${i}`;
      nodes.push({
        id: tId,
        type: 'transformNode',
        position: { x: START_X + GAP_X * (i + 1), y: Y },
        data: {
          label: t.label || `转换 ${i + 1}`,
          nodeType: 'transform',
          config: { transformType: t.type, ...t },
        },
      });
      edges.push({ id: `e-${prevId}-${tId}`, source: prevId, target: tId, type: 'default', animated: true });
      prevId = tId;
    });

    const compId = 'target';
    nodes.push({
      id: compId,
      type: 'componentNode',
      position: { x: START_X + GAP_X * ((source.transforms?.length || 0) + 1), y: Y },
      data: {
        label: source.sourceField || '组件绑定',
        nodeType: 'component',
        config: { propName: source.sourceField },
      },
    });
    edges.push({ id: `e-${prevId}-${compId}`, source: prevId, target: compId, type: 'default', animated: true });

    editor.setFlow(nodes, edges);
  }

  function addTransformNode(label: string, transformType: string) {
    const lastNode = [...editor.nodes.value].reverse().find((n) => n.data?.nodeType === 'transform' || n.data?.nodeType === 'dataSource');
    if (!lastNode) return;

    const GAP_X = 220;
    const newNode: FlowNode = {
      id: `transform_${Date.now()}`,
      type: 'transformNode',
      position: { x: lastNode.position.x + GAP_X, y: lastNode.position.y },
      data: {
        label,
        nodeType: 'transform',
        config: { transformType },
      },
    };
    editor.addNode(newNode);

    const compEdge = editor.edges.value.find((e) => {
      const target = editor.nodes.value.find((n) => n.id === e.target);
      return target?.data?.nodeType === 'component';
    });
    if (compEdge) {
      const compNode = editor.nodes.value.find((n) => n.id === compEdge.target);
      if (compNode) {
        compNode.position.x += GAP_X;
        editor.addEdge({
          id: `e-${newNode.id}-${compNode.id}`,
          source: newNode.id,
          target: compNode.id,
          type: 'default',
          animated: true,
        });
      }
    }

    editor.addEdge({
      id: `e-${lastNode.id}-${newNode.id}`,
      source: lastNode.id,
      target: newNode.id,
      type: 'default',
      animated: true,
    });
  }

  return { ...editor, initFromApiRef, addTransformNode };
}
