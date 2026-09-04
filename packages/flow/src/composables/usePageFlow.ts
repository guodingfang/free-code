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
    apis.forEach((api: any, i: number) => {
      nodes.push({
        id: `api-${api.id || i}`,
        type: 'dataSourceNode',
        position: { x: 50, y: 50 + i * GAP_Y },
        data: {
          label: api.name || api.sourceUrl || api.id,
          nodeType: 'dataSource',
          sourceType: api.sourceType || 'api',
          config: { apiId: api.id, sourceUrl: api.sourceUrl },
        },
      });
    });

    // 组件节点（收集有 apiRefs 的组件）
    const compEntries = Object.entries(elementsMap).filter(([_, comp]: [string, any]) => {
      const refs = comp?.config?.apiRefs;
      return refs && refs.length > 0;
    });

    compEntries.forEach(([id, comp]: [string, any], i: number) => {
      const compNodeId = `comp-${id}`;
      nodes.push({
        id: compNodeId,
        type: 'componentNode',
        position: { x: 600, y: 50 + i * GAP_Y },
        data: {
          label: (comp as any).type || id,
          nodeType: 'component',
          icon: '🧩',
          config: { id },
        },
      });

      ((comp as any).config.apiRefs || []).forEach((ref: any) => {
        const srcId = `api-${ref.apiId}`;
        if (nodes.find((n) => n.id === srcId)) {
          edges.push({
            id: `e-${srcId}-${compNodeId}`,
            source: srcId,
            target: compNodeId,
            type: 'default',
            animated: true,
            label: ref.sourceField || undefined,
          });
        }
      });
    });

    editor.setFlow(nodes, edges);
  }

  return { ...editor, initFromPage };
}
