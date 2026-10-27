import { computed } from 'vue';
import type { FlowEdge, FlowNode } from '../../../types';
import { edgeKindOf } from '../../relation';
import type { RelationItem } from '../../shared/RelationList';

interface OverviewRelationsOptions {
  node: () => FlowNode | null;
  nodes: () => FlowNode[];
  edges: () => FlowEdge[];
}

/** 数据流总览面板：节点信息行与上下游关系（只读） */
export const useOverviewRelations = (options: OverviewRelationsOptions) => {
  const labelById = computed(() => {
    const labels: Record<string, string> = {};
    options.nodes().forEach((node) => {
      labels[node.id] = typeof node.data?.label === 'string' ? node.data.label : node.id;
    });
    return labels;
  });

  const infoRows = computed<Array<{ k: string; v: string }>>(() => {
    const node = options.node();
    if (!node) return [];
    const data: any = node.data || {};
    const config = (data.config || {}) as any;
    const rows: Array<{ k: string; v: string }> = [];
    if (data.nodeType === 'component') {
      rows.push({ k: '组件类型', v: String(config.type ?? '-') });
      rows.push({ k: '组件名', v: String(config.name ?? data.label ?? '-') });
      rows.push({ k: 'ID', v: String(config.id ?? '-') });
      if (config.parentName) rows.push({ k: '父级', v: String(config.parentName) });
      if (config.slot) rows.push({ k: '插槽', v: String(config.slot) });
    } else if (data.sourceType === 'api') {
      rows.push({ k: '数据接口', v: String(config.name ?? config.apiId ?? '-') });
      rows.push({ k: '类型', v: String(config.sourceType ?? 'api') });
      if (config.urlLine) rows.push({ k: '请求', v: String(config.urlLine) });
      rows.push({ k: '自动加载', v: config.autoLoad ? '是' : '否' });
      if (data.status) rows.push({ k: '运行时', v: statusText(data.status) });
    } else if (data.sourceType === 'dict') {
      rows.push({ k: '字典类型', v: String(config.dictType ?? '-') });
      if (data.status) rows.push({ k: '运行时', v: statusText(data.status) });
    } else if (data.sourceType === 'variable') {
      rows.push({ k: '变量名', v: String(config.varKey ?? '-') });
      if (config.type) rows.push({ k: '类型', v: String(config.type) });
      if (config.defaultValue !== undefined && config.defaultValue !== '') {
        rows.push({ k: '默认值', v: String(config.defaultValue) });
      }
    }
    return rows;
  });

  const incoming = computed<RelationItem[]>(() => {
    const node = options.node();
    if (!node) return [];
    return options
      .edges()
      .filter((edge) => edge.target === node.id)
      .map((edge) => ({
        kind: edgeKindOf(edge),
        summary: typeof edge.label === 'string' ? edge.label : '',
        other: labelById.value[edge.source] || edge.source,
      }));
  });
  const outgoing = computed<RelationItem[]>(() => {
    const node = options.node();
    if (!node) return [];
    return options
      .edges()
      .filter((edge) => edge.source === node.id)
      .map((edge) => ({
        kind: edgeKindOf(edge),
        summary: typeof edge.label === 'string' ? edge.label : '',
        other: labelById.value[edge.target] || edge.target,
      }));
  });

  return { infoRows, incoming, outgoing };
};

function statusText(status: string): string {
  if (status === 'loading') return '加载中…';
  if (status === 'error') return '加载失败';
  if (status === 'success') return '已加载（有数据）';
  return '未加载';
}
