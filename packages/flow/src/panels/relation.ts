import type { FlowEdge } from '../types';
import { FLOW_COLORS } from '../utils/flowColors';

/** 关系种类 → 文案 + 配色（总览 / 字段映射两个面板共用，避免各写一份） */
export interface RelationKindMeta {
  label: string;
  color: string;
  background: string;
}

export const RELATION_KINDS: Record<string, RelationKindMeta> = {
  tree: { label: '嵌套', color: FLOW_COLORS.tree, background: FLOW_COLORS.treeSoft },
  bind: { label: '数据绑定', color: FLOW_COLORS.primary, background: FLOW_COLORS.primarySoft },
  trigger: { label: '事件触发', color: FLOW_COLORS.trigger, background: FLOW_COLORS.triggerSoft },
  varref: { label: '引用变量', color: FLOW_COLORS.ref, background: FLOW_COLORS.refSoft },
  apiref: { label: '读取数据', color: FLOW_COLORS.apiref, background: FLOW_COLORS.apirefSoft },
  map: { label: '字段映射', color: FLOW_COLORS.primary, background: FLOW_COLORS.primarySoft },
};

export const relationMeta = (kind: string): RelationKindMeta =>
  RELATION_KINDS[kind] || { label: '关联', color: FLOW_COLORS.muted, background: 'var(--background-color-subtle)' };

/** 边 id 前缀即关系种类（tree- / bind- / trigger- / varref- / apiref- / map-） */
export const edgeKindOf = (edge: FlowEdge): string => {
  const prefix = String(edge.id || '').split('-')[0];
  return RELATION_KINDS[prefix] ? prefix : '';
};

/** 节点类别 → 面板头标记（总览 / 映射把组件、接口、变量、字典放在同一张图里） */
export const nodeKindLabel = (data: any): string => {
  if (data?.nodeType === 'component') return '组件';
  if (data?.sourceType === 'api') return '接口';
  if (data?.sourceType === 'dict') return '字典';
  if (data?.sourceType === 'variable') return '变量';
  return '';
};
