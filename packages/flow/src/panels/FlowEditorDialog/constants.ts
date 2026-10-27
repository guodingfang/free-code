import type { Component } from 'vue';
import { Network, Workflow, Zap } from '@free-code/icons';
import type { FlowMode } from '../../types';
import { FLOW_COLORS } from '../../utils/flowColors';
import { buildDataMapping } from '../../utils/buildDataMapping';
import { buildPageOverview } from '../../utils/buildPageOverview';
import { eventToFlow } from '../../utils/flowConverter';

// 自定义节点：只注册当前模式实际用到的节点类型。
// （vue-flow 通过 nodeTypes prop 解析自定义节点，slot key 需带 node- 前缀，
//   裸 key 无法命中 → 节点回退默认渲染并产生 [object Object]。模块级常量保证引用稳定。）
import TriggerNode from '../../nodes/TriggerNode';
import ActionNode from '../../nodes/ActionNode';
import DataSourceNode from '../../nodes/DataSourceNode';
import ComponentNode from '../../nodes/ComponentNode';

export const nodeTypes: Record<string, any> = {
  triggerNode: TriggerNode,
  actionNode: ActionNode,
  dataSourceNode: DataSourceNode,
  componentNode: ComponentNode,
};

/** 模式 → 节点/连线构建器（data-mapping 额外返回 apiFields 供面板下拉） */
export type BuilderResult = { nodes: any[]; edges: any[]; apiFields?: Record<string, string[]> };

export const MODE_BUILDERS: Record<FlowMode, (sourceData: any) => BuilderResult> = {
  'event-chain': (sourceData) => eventToFlow(sourceData),
  'page-overview': (sourceData) => buildPageOverview(sourceData),
  'data-mapping': (sourceData) => buildDataMapping(sourceData),
};

/** 模式 → 弹窗标题 + 标题图标 + 一句说明（说明同时承担「这张图能做什么」的引导） */
export const MODE_META: Record<FlowMode, { title: string; icon: Component; description: string }> = {
  'event-chain': {
    title: '事件动作链编辑器',
    icon: Zap,
    description: '按触发顺序编排动作，可拖线连接节点、按 Delete 删除选中节点',
  },
  'page-overview': {
    title: '页面数据流总览',
    icon: Network,
    description: '只读血缘视图：组件树、数据来源与事件触发关系',
  },
  'data-mapping': {
    title: '页面数据流 · 双向映射',
    icon: Workflow,
    description: '接口字段 → 组件消费槽位的字段级映射，改完点右上「保存」写回页面',
  },
};

/** 总览边引用的箭头 marker（颜色与连线语义一一对应） */
export const EDGE_MARKERS = [
  { id: 'arrow-data', color: FLOW_COLORS.primary },
  { id: 'arrow-trigger', color: FLOW_COLORS.trigger },
  { id: 'arrow-ref', color: FLOW_COLORS.ref },
  { id: 'arrow-miss', color: FLOW_COLORS.danger },
  { id: 'arrow-success', color: FLOW_COLORS.success },
  { id: 'arrow-fail', color: FLOW_COLORS.danger },
];

export interface LegendEntry {
  label: string;
  color: string;
  dashed: boolean;
}

/** 总览 / 字段映射用连线表达语义，配一条图例；事件链靠节点顺序即可读懂，不需要 */
export const legendEntriesFor = (mode: FlowMode): LegendEntry[] =>
  mode === 'event-chain'
    ? []
    : [
        { label: '嵌套结构', color: FLOW_COLORS.tree, dashed: true },
        { label: '数据绑定', color: FLOW_COLORS.primary, dashed: false },
        { label: '事件触发', color: FLOW_COLORS.trigger, dashed: false },
        { label: '引用变量', color: FLOW_COLORS.ref, dashed: true },
        { label: '读取数据', color: FLOW_COLORS.apiref, dashed: true },
        ...(mode === 'data-mapping' ? [{ label: '字段未命中', color: FLOW_COLORS.danger, dashed: true }] : []),
      ];
