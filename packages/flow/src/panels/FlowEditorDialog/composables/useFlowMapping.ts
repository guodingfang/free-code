import { confirmDelete } from '@free-code/ui';
import { FLOW_COLORS } from '../../../utils/flowColors';
import type { FlowState } from './useFlowState';

/** data-mapping 映射边：按边 id / 组件+槽位定位、改源字段、解除映射 */
export const useFlowMapping = (state: FlowState) => {
  const { edges, apiFields, selectedEdgeId, snapshot } = state;

  const mappingEdge = (id: string) => edges.value.find((edge: any) => edge.id === id && edge.data?.mapping);
  const mappingEdgeByKey = (compId: string, slotKey: string) =>
    edges.value.find((edge: any) => edge.data?.mapping?.compId === compId && edge.data?.mapping?.slotKey === slotKey);

  const removeMappingEdgeById = async (id: string) => {
    const targetEdge = mappingEdge(id);
    if (!targetEdge) return;
    const mappingLabel = targetEdge?.data?.mapping?.slotLabel || targetEdge?.data?.mapping?.slotKey || '该槽位';
    const ok = await confirmDelete(`确定解除「${mappingLabel}」的数据映射吗？`);
    if (!ok) return;
    snapshot();
    edges.value = edges.value.filter((edge: any) => edge.id !== id);
    selectedEdgeId.value = null;
  };
  /** 面板「✕ 解除」：删掉该槽位的映射边（保存时 diff 会写回清空槽位字面量） */
  const removeMappingByKey = (compId: string, slotKey: string) => {
    const edge = mappingEdgeByKey(compId, slotKey);
    if (edge) removeMappingEdgeById(edge.id);
  };
  /** 面板改源字段：更新该映射边的字段与命中态 */
  const setMappingField = (compId: string, slotKey: string, field: string) => {
    const targetEdge = mappingEdgeByKey(compId, slotKey);
    if (!targetEdge) return;
    const apiId: string = targetEdge.data.mapping.apiId;
    const keys = apiFields.value[apiId] || [];
    const resolved = keys.length === 0 ? true : keys.includes(field);
    snapshot();
    edges.value = edges.value.map((edge: any) => {
      const mapping = edge?.data?.mapping;
      if (!mapping || mapping.compId !== compId || mapping.slotKey !== slotKey) return edge;
      return {
        ...edge,
        label: field,
        markerEnd: resolved ? 'url(#arrow-data)' : 'url(#arrow-miss)',
        data: { ...edge.data, mapping: { ...mapping, field, resolved } },
        style: resolved
          ? { stroke: FLOW_COLORS.primary, strokeWidth: 1.2 }
          : { stroke: FLOW_COLORS.danger, strokeWidth: 1.2, strokeDasharray: '5 4' },
      };
    });
  };

  return { mappingEdge, mappingEdgeByKey, removeMappingEdgeById, removeMappingByKey, setMappingField };
};
