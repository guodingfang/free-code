import type { FlowNode, FlowEdge } from '../types';
import { useFlowEditor } from './useFlowEditor';

/** 组件交互全景模式（只读） */
export function useComponentFlow() {
  const editor = useFlowEditor();

  /**
   * 从 pageStore 收集选中组件的所有关联，构建全景图
   * @param selectedId 选中组件 ID
   * @param elementsMap 页面所有组件的扁平 Map
   */
  function initFromComponent(selectedId: string, elementsMap: Record<string, any>) {
    const nodes: FlowNode[] = [];
    const edges: FlowEdge[] = [];
    const component = elementsMap[selectedId];
    if (!component) return;

    const GAP_Y = 120;
    const CENTER_X = 400;

    // 中心组件节点
    nodes.push({
      id: `comp-${selectedId}`,
      type: 'componentNode',
      position: { x: CENTER_X, y: 200 },
      data: {
        label: component.type || selectedId,
        nodeType: 'component',
        icon: '🧩',
        config: { id: selectedId },
      },
    });

    // 左侧：数据源
    const apiRefs: any[] = component.config?.apiRefs || [];
    apiRefs.forEach((apiRef: any, index: number) => {
      const sourceNodeId = `src-${apiRef.apiId || index}`;
      if (!nodes.find((node) => node.id === sourceNodeId)) {
        nodes.push({
          id: sourceNodeId,
          type: 'dataSourceNode',
          position: { x: 50, y: 100 + index * GAP_Y },
          data: {
            label: apiRef.apiId || '数据源',
            nodeType: 'dataSource',
            sourceType: 'api',
            config: { apiId: apiRef.apiId, sourceField: apiRef.sourceField },
          },
        });
      }
      edges.push({
        id: `e-${sourceNodeId}-comp-${selectedId}`,
        source: sourceNodeId,
        target: `comp-${selectedId}`,
        type: 'default',
        animated: true,
      });
    });

    // 右侧：事件输出
    const events: any[] = component.config?.events || [];
    let eventIndex = 0;
    events.forEach((event: any) => {
      (event.actions || []).forEach((action: any, actionIndex: number) => {
        const actionNodeId = `act-${event.eventName}-${actionIndex}`;
        nodes.push({
          id: actionNodeId,
          type: 'actionNode',
          position: { x: 750, y: 100 + eventIndex * GAP_Y },
          data: {
            label: action.params?.title || action.params?.apiId || action.type,
            nodeType: 'action',
            actionType: action.type,
            config: { ...action, eventName: event.eventName },
          },
        });
        edges.push({
          id: `e-comp-${selectedId}-${actionNodeId}`,
          source: `comp-${selectedId}`,
          target: actionNodeId,
          type: 'default',
        });
        eventIndex++;
      });
    });

    editor.setFlow(nodes, edges);
  }

  return { ...editor, initFromComponent };
}
