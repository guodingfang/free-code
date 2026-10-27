import { computed } from 'vue';
import type { FlowEdge, FlowNode, FieldMapping } from '../../../types';
import { edgeKindOf } from '../../relation';
import type { RelationItem } from '../../shared/RelationList';

export interface MappingEditFieldPayload {
  compId: string;
  slotKey: string;
  field: string;
}

export interface MappingUnbindPayload {
  compId: string;
  slotKey: string;
}

interface MappingRelationsOptions {
  node: () => FlowNode | null;
  nodes: () => FlowNode[];
  edges: () => FlowEdge[];
  onSelect: (id: string) => void;
  onEditField: (payload: MappingEditFieldPayload) => void;
  onUnbind: (payload: MappingUnbindPayload) => void;
}

/** 字段映射面板：上下游关系、选中组件的映射行与编辑/解除动作 */
export const useMappingRelations = (options: MappingRelationsOptions) => {
  const labelById = computed(() => {
    const labels: Record<string, string> = {};
    options.nodes().forEach((node) => {
      labels[node.id] = typeof node.data?.label === 'string' ? node.data.label : node.id;
    });
    return labels;
  });

  /** 选中组件（elementsMap 元素 id） */
  const componentId = computed(() => {
    const node = options.node();
    return node && node.data?.nodeType === 'component' ? (node.data.config?.id as string) || '' : '';
  });
  const apiInfo = computed<any>(() => options.node()?.data?.config?.apiInfo || null);

  const jump = (id: string) => {
    if (id) options.onSelect(id);
  };

  /** 上游/下游（导航，全部行可点击跳选对端） */
  const upstream = computed<RelationItem[]>(() => {
    const node = options.node();
    if (!node) return [];
    return options
      .edges()
      .filter((edge) => edge.target === node.id)
      .map((edge) => ({
        kind: edge.data?.mapping ? 'bind' : edgeKindOf(edge),
        other: labelById.value[edge.source] || edge.source,
        otherId: edge.source,
        mapping: edge.data?.mapping,
      }));
  });
  const downstream = computed<RelationItem[]>(() => {
    const node = options.node();
    if (!node) return [];
    return options
      .edges()
      .filter((edge) => edge.source === node.id)
      .map((edge) => ({
        kind: edge.data?.mapping ? 'bind' : edgeKindOf(edge),
        other: labelById.value[edge.target] || edge.target,
        otherId: edge.target,
        mapping: edge.data?.mapping,
      }));
  });

  /** 选中组件的字段映射条目（按槽位稳定） */
  const mappingRows = computed<FieldMapping[]>(() => {
    if (!componentId.value) return [];
    return options
      .edges()
      .map((edge) => edge.data?.mapping)
      .filter((mapping): mapping is FieldMapping => !!mapping && mapping.compId === componentId.value);
  });

  const editField = (mapping: FieldMapping, field: string) => {
    if (field === mapping.field) return;
    options.onEditField({ compId: mapping.compId, slotKey: mapping.slotKey, field });
  };
  const unbind = (mapping: FieldMapping) => {
    options.onUnbind({ compId: mapping.compId, slotKey: mapping.slotKey });
  };

  return { apiInfo, upstream, downstream, mappingRows, jump, editField, unbind };
};
