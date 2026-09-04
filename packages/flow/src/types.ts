/** 流程编辑器模式：仅保留有真实调用方的模式（事件动作链编辑 / 整页数据流总览） */
export type FlowMode = 'event-chain' | 'page-overview';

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
  data?: { edgeType?: 'success' | 'fail' | 'data' | 'default' };
  [key: string]: any;
}

/** Action 类型中文名称映射 */
export const ACTION_TYPE_LABELS: Record<string, string> = {
  callApi: '调用接口',
  refresh: '刷新接口',
  message: '消息提示',
  navigate: '页面跳转',
  copy: '复制内容',
  custom: '自定义',
};

/** Action 类型颜色映射 */
export const ACTION_TYPE_COLORS: Record<string, string> = {
  callApi: '#409eff',
  refresh: '#67c23a',
  message: '#e6a23c',
  navigate: '#9b59b6',
  copy: '#909399',
  custom: '#606266',
};

/** 数据源类型颜色映射 */
export const SOURCE_TYPE_COLORS: Record<string, string> = {
  api: '#409eff',
  database: '#00b894',
  static: '#e67e22',
  expression: '#9b59b6',
  dict: '#e84393',
  variable: '#13c2c2',
};

/** 运行时状态颜色映射（数据源节点状态小圆点） */
export const SOURCE_STATUS_COLORS: Record<string, string> = {
  success: '#67c23a',
  loading: '#e6a23c',
  error: '#f56c6c',
  idle: '#909399',
};
