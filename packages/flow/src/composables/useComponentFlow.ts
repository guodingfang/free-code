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
    const comp = elementsMap[selectedId];
    if (!comp) return;

    const GAP_Y = 120;
    const CENTER_X = 400;

    // 中心组件节点
    nodes.push({
      id: `comp-${selectedId}`,
      type: 'componentNode',
      position: { x: CENTER_X, y: 200 },
      data: {
        label: comp.type || selectedId,
        nodeType: 'component',
        icon: '🧩',
        config: { id: selectedId },
      },
    });

    // 左侧：数据源
    const apiRefs: any[] = comp.config?.apiRefs || [];
    apiRefs.forEach((ref: any, i: number) => {
      const srcId = `src-${ref.apiId || i}`;
      if (!nodes.find((n) => n.id === srcId)) {
        nodes.push({
          id: srcId,
          type: 'dataSourceNode',
          position: { x: 50, y: 100 + i * GAP_Y },
          data: {
            label: ref.apiId || '数据源',
            nodeType: 'dataSource',
            sourceType: 'api',
            config: { apiId: ref.apiId, sourceField: ref.sourceField },
          },
        });
      }
      edges.push({
        id: `e-${srcId}-comp-${selectedId}`,
        source: srcId,
        target: `comp-${selectedId}`,
        type: 'default',
        animated: true,
      });
    });

    // 右侧：事件输出
    const events: any[] = comp.config?.events || [];
    let evtIdx = 0;
    events.forEach((evt: any) => {
      (evt.actions || []).forEach((action: any, j: number) => {
        const actId = `act-${evt.eventName}-${j}`;
        nodes.push({
          id: actId,
          type: 'actionNode',
          position: { x: 750, y: 100 + evtIdx * GAP_Y },
          data: {
            label: action.params?.title || action.params?.apiId || action.type,
            nodeType: 'action',
            actionType: action.type,
            config: { ...action, eventName: evt.eventName },
          },
        });
        edges.push({
          id: `e-comp-${selectedId}-${actId}`,
          source: `comp-${selectedId}`,
          target: actId,
          type: 'default',
        });
        evtIdx++;
      });
    });

    editor.setFlow(nodes, edges);
  }

  return { ...editor, initFromComponent };
}
