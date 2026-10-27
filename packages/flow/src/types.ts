import { FLOW_COLORS } from './utils/flowColors';

/** 流程编辑器模式：仅保留有真实调用方的模式（事件动作链编辑 / 整页数据流总览 / 字段级数据映射） */
export type FlowMode = 'event-chain' | 'page-overview' | 'data-mapping';

/**
 * 字段级映射目标：组件里一个「可被数据字段喂入」的消费槽位。
 * - sourceField：整组件级 config.api.sourceField（无结构化消费的兜底绑定）；
 * - literalKey：config.props 下某具体属性存的是源字段字面量（TablePro columns[i].field、
 *   ChartPro xField / grids[].series[].field / rowKey），改映射 = 改这个字面量。
 */
export type MappingTarget = { kind: 'sourceField' } | { kind: 'literalKey'; propPath: Array<string | number> };

/**
 * 一条「源字段 → 组件槽位」的映射（挂在字段级连边 data.mapping 上）。
 * 由 buildDataMapping 从页面快照推导，编辑时面板就地改 field 后随保存 diff 写回。
 */
export interface FieldMapping {
  /** 数据源 apiId（对应 api- 节点） */
  apiId: string;
  /** 消费组件元素 id（elementsMap 键，非画布节点 id） */
  compId: string;
  /** 当前映射的源字段（写入槽位的字面量 / config.api.sourceField 值） */
  field: string;
  target: MappingTarget;
  /** 槽位稳定标识（供 diff：与字段值无关，标识「改的是哪个槽」），如 columns:2:field */
  slotKey: string;
  /** 槽位可读标签（如「列·年龄」「系列·销售额」「行标识」），编辑字段时不变 */
  slotLabel: string;
  /** 目标字段是否命中该 api 样例/消费键（未命中 → 红虚线告警；无样例时保守视为命中） */
  resolved: boolean;
}

/** 流程节点自定义数据 */
export interface FlowNodeData {
  label: string;
  nodeType: 'trigger' | 'action' | 'dataSource' | 'transform' | 'component' | 'branch';
  refType?: string;
  refId?: string;
  actionType?: string;
  sourceType?: string;
  icon?: string;
  /** 节点强调色（组件节点区分「容器 / 叶子」的左侧色条） */
  accent?: string;
  status?: 'idle' | 'running' | 'loading' | 'success' | 'error';
  config?: Record<string, any>;
  /** data-mapping：结构化组件底部展开的字段级手柄（每消费槽位一个，错位分布） */
  handleSpots?: Array<{
    id: string;
    side: 'top' | 'bottom' | 'left' | 'right';
    offsetPct: string;
    color: string;
  }>;
}

/** 流程节点（兼容 vue-flow Node 接口） */
export interface FlowNode {
  id: string;
  type: string;
  position: { x: number; y: number };
  data?: FlowNodeData;
  [key: string]: any;
}

/** 流程连线（兼容 vue-flow Edge 接口） */
export interface FlowEdge {
  id: string;
  source: string;
  target: string;
  type?: string;
  label?: string;
  animated?: boolean;
  sourceHandle?: string | null;
  targetHandle?: string | null;
  data?: {
    edgeType?: 'success' | 'fail' | 'data' | 'default';
    /** 字段级映射边：data-mapping 模式下由 buildDataMapping 推导并携带 */
    mapping?: FieldMapping;
  };
  [key: string]: any;
}

/** Action 类型中文名称映射 */
export const ACTION_TYPE_LABELS: Record<string, string> = {
  callApi: '调用接口',
  refresh: '刷新接口',
  message: '消息提示',
  resetVariable: '重置变量',
  navigate: '页面跳转',
  copy: '复制内容',
  custom: '自定义',
};

/** Action 类型颜色映射（语义状态走 token，跟随主题；分类色保持固定色相） */
export const ACTION_TYPE_COLORS: Record<string, string> = {
  callApi: FLOW_COLORS.primary,
  refresh: FLOW_COLORS.success,
  message: FLOW_COLORS.trigger,
  resetVariable: 'var(--warning-color)',
  navigate: FLOW_COLORS.apiref,
  copy: 'var(--info-color)',
  custom: 'var(--foreground-color-secondary)',
};

/** Action 类型 → lucide 图标（与节点图标块共用，构建器只存字符串，由节点渲染） */
export const ACTION_TYPE_ICONS: Record<string, string> = {
  callApi: 'lucide:send',
  refresh: 'lucide:refresh-cw',
  message: 'lucide:message-circle',
  resetVariable: 'lucide:rotate-ccw',
  navigate: 'lucide:external-link',
  copy: 'lucide:copy',
  custom: 'lucide:settings',
};

/** Action 类型 → 图标（未知类型回退「设置」图标） */
export const getActionTypeIcon = (type: string): string => ACTION_TYPE_ICONS[type] || 'lucide:settings';

/** 数据源类型颜色映射（分类色：只表达类别，不随主题色变化） */
export const SOURCE_TYPE_COLORS: Record<string, string> = {
  api: FLOW_COLORS.primary,
  database: '#00b894',
  static: '#e67e22',
  expression: FLOW_COLORS.apiref,
  dict: '#e84393',
  variable: FLOW_COLORS.ref,
};

/** 运行时状态颜色映射（数据源节点状态小圆点，走反馈色 token） */
export const SOURCE_STATUS_COLORS: Record<string, string> = {
  success: FLOW_COLORS.success,
  loading: FLOW_COLORS.trigger,
  error: FLOW_COLORS.danger,
  idle: 'var(--foreground-color-disabled)',
};
