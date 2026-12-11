import { FLOW_COLORS } from './utils/flowColors';

export type FlowMode = 'event-chain' | 'page-overview' | 'data-mapping';

/**
 * 字段级映射目标：sourceField = 整组件级 config.api.sourceField（兜底绑定）；
 * literalKey = config.props 下某属性的源字段字面量（如 TablePro columns[i].field）。
 */
export type MappingTarget = { kind: 'sourceField' } | { kind: 'literalKey'; propPath: Array<string | number> };

export interface FieldMapping {
  apiId: string;
  /** 消费组件元素 id（elementsMap 键，非画布节点 id） */
  compId: string;
  field: string;
  target: MappingTarget;
  /** 槽位稳定标识（供 diff，与字段值无关），如 columns:2:field */
  slotKey: string;
  slotLabel: string;
  /** 目标字段是否命中该 api 样例/消费键（未命中 → 红虚线；无样例时保守视为命中） */
  resolved: boolean;
}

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

export interface FlowNode {
  id: string;
  type: string;
  position: { x: number; y: number };
  data?: FlowNodeData;
  [key: string]: any;
}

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
    /** 字段级映射边：data-mapping 模式下由 buildDataMapping 推导 */
    mapping?: FieldMapping;
  };
  [key: string]: any;
}

export const ACTION_TYPE_LABELS: Record<string, string> = {
  callApi: '调用接口',
  refresh: '刷新接口',
  message: '消息提示',
  resetVariable: '重置变量',
  setVariable: '设置变量',
  download: '导出文件',
  navigate: '页面跳转',
  copy: '复制内容',
  custom: '自定义',
};

export const ACTION_TYPE_COLORS: Record<string, string> = {
  callApi: FLOW_COLORS.primary,
  refresh: FLOW_COLORS.success,
  message: FLOW_COLORS.trigger,
  resetVariable: 'var(--warning-color)',
  setVariable: 'var(--primary-color)',
  download: FLOW_COLORS.apiref,
  navigate: FLOW_COLORS.apiref,
  copy: 'var(--info-color)',
  custom: 'var(--foreground-color-secondary)',
};

export const ACTION_TYPE_ICONS: Record<string, string> = {
  callApi: 'lucide:send',
  refresh: 'lucide:refresh-cw',
  message: 'lucide:message-circle',
  resetVariable: 'lucide:rotate-ccw',
  setVariable: 'lucide:pen-line',
  download: 'lucide:download',
  navigate: 'lucide:external-link',
  copy: 'lucide:copy',
  custom: 'lucide:settings',
};

export const getActionTypeIcon = (type: string): string => ACTION_TYPE_ICONS[type] || 'lucide:settings';

/** 数据源类型分类色（只表达类别，不随主题色变化） */
export const SOURCE_TYPE_COLORS: Record<string, string> = {
  api: FLOW_COLORS.primary,
  database: '#00b894',
  static: '#e67e22',
  expression: FLOW_COLORS.apiref,
  dict: '#e84393',
  variable: FLOW_COLORS.ref,
};

export const SOURCE_STATUS_COLORS: Record<string, string> = {
  success: FLOW_COLORS.success,
  loading: FLOW_COLORS.trigger,
  error: FLOW_COLORS.danger,
  idle: 'var(--foreground-color-disabled)',
};
