import type { FlowNode, FlowEdge } from '../types';
import { useFlowEditor } from './useFlowEditor';

/** 页面数据流模式（只读） */
export function usePageFlow() {
  const editor = useFlowEditor();

  /**
   * 从 pageStore 收集所有 ApiDefinition 和组件的 ApiRef，构建全局数据流图
   * @param apis 页面级 API 定义列表
   * @param elementsMap 页面所有组件的扁平 Map
   */
  function initFromPage(apis: any[], elementsMap: Record<string, any>) {
    const nodes: FlowNode[] = [];
    const edges: FlowEdge[] = [];
    const GAP_Y = 120;

    // 顶部：全局数据源
    apis.forEach((api: any, index: number) => {
      nodes.push({
        id: `api-${api.id || index}`,
        type: 'dataSourceNode',
        position: { x: 50, y: 50 + index * GAP_Y },
        data: {
          label: api.name || api.sourceUrl || api.id,
          nodeType: 'dataSource',
          sourceType: api.sourceType || 'api',
          config: { apiId: api.id, sourceUrl: api.sourceUrl },
        },
      });
    });

    // 组件节点（收集有 apiRefs 的组件）
    const compEntries = Object.entries(elementsMap).filter(([_, component]: [string, any]) => {
      const apiRefs = component?.config?.apiRefs;
      return apiRefs && apiRefs.length > 0;
    });

    compEntries.forEach(([id, component]: [string, any], index: number) => {
      const componentNodeId = `comp-${id}`;
      nodes.push({
        id: componentNodeId,
        type: 'componentNode',
        position: { x: 600, y: 50 + index * GAP_Y },
        data: {
          label: (component as any).type || id,
          nodeType: 'component',
          icon: '🧩',
          config: { id },
        },
      });

      ((component as any).config.apiRefs || []).forEach((apiRef: any) => {
        const sourceNodeId = `api-${apiRef.apiId}`;
        if (nodes.find((node) => node.id === sourceNodeId)) {
          edges.push({
            id: `e-${sourceNodeId}-${componentNodeId}`,
            source: sourceNodeId,
            target: componentNodeId,
            type: 'default',
            animated: true,
            label: apiRef.sourceField || undefined,
          });
        }
      });
    });

    editor.setFlow(nodes, edges);
  }

  return { ...editor, initFromPage };
}
