import type { FlowNode, FlowEdge } from '../types';
import { useFlowEditor } from './useFlowEditor';

/** 数据管道编辑模式 */
export function useDataFlow() {
  const editor = useFlowEditor();

  function initFromApiRef(source: {
    apiId?: string;
    sourceField?: string;
    transforms?: any[];
    sourceType?: string;
    sourceUrl?: string;
  }) {
    const nodes: FlowNode[] = [];
    const edges: FlowEdge[] = [];
    const GAP_X = 220;
    const START_X = 50;
    const START_Y = 100;

    const sourceId = 'datasource';
    nodes.push({
      id: sourceId,
      type: 'dataSourceNode',
      position: { x: START_X, y: START_Y },
      data: {
        label: source.apiId || source.sourceUrl || '数据源',
        nodeType: 'dataSource',
        sourceType: source.sourceType || 'api',
        config: { sourceUrl: source.sourceUrl, apiId: source.apiId },
      },
    });

    let previous = sourceId;

    (source.transforms || []).forEach((transform: any, index: number) => {
      const transformNodeId = `transform_${index}`;
      nodes.push({
        id: transformNodeId,
        type: 'transformNode',
        position: { x: START_X + GAP_X * (index + 1), y: START_Y },
        data: {
          label: transform.label || `转换 ${index + 1}`,
          nodeType: 'transform',
          config: { transformType: transform.type, ...transform },
        },
      });
      edges.push({
        id: `e-${previous}-${transformNodeId}`,
        source: previous,
        target: transformNodeId,
        type: 'default',
        animated: true,
      });
      previous = transformNodeId;
    });

    const compId = 'target';
    nodes.push({
      id: compId,
      type: 'componentNode',
      position: { x: START_X + GAP_X * ((source.transforms?.length || 0) + 1), y: START_Y },
      data: {
        label: source.sourceField || '组件绑定',
        nodeType: 'component',
        config: { propName: source.sourceField },
      },
    });
    edges.push({ id: `e-${previous}-${compId}`, source: previous, target: compId, type: 'default', animated: true });

    editor.setFlow(nodes, edges);
  }

  function addTransformNode(label: string, transformType: string) {
    const lastNode = [...editor.nodes.value]
      .reverse()
      .find((node) => node.data?.nodeType === 'transform' || node.data?.nodeType === 'dataSource');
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

    const componentEdge = editor.edges.value.find((edge) => {
      const targetNode = editor.nodes.value.find((node) => node.id === edge.target);
      return targetNode?.data?.nodeType === 'component';
    });
    if (componentEdge) {
      const componentNode = editor.nodes.value.find((node) => node.id === componentEdge.target);
      if (componentNode) {
        componentNode.position.x += GAP_X;
        editor.addEdge({
          id: `e-${newNode.id}-${componentNode.id}`,
          source: newNode.id,
          target: componentNode.id,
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
