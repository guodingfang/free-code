import type { ApiDefinition, ComItemType, EventType, PageDictRef, PageVariable } from '@free-code/types';

/**
 * 页面检查快照：只声明分析需要的字段。
 *
 * 调用方（编辑器 Header）直接把 `usePageStore()` 传进来即可 —— Pinia store 的字段
 * 与这里结构兼容，且是响应式的，弹框打开期间页面改动会触发重新分析。
 */
export interface PageInspectorSnapshot {
  pageId?: string;
  pageName?: string;
  moduleId?: string | null;
  moduleName?: string | null;
  config?: PageConfigLike;
  /** 历史遗留的页面事件展示字段，值里可能带表达式 */
  events?: Array<{ name: string; value: string }>;
  apis?: Record<string, ApiDefinition>;
  variables?: PageVariable[];
  dicts?: PageDictRef[];
  /** undefined 表示跟随模块；[] 表示显式不使用 */
  styleSetIds?: string[];
  elements?: ComItemType[];
  elementsMap?: Record<string, PageElementEntry>;
}

/** 页面配置的宽松形态：分析只读 events / props，不关心具体字段 */
export interface PageConfigLike {
  props?: Record<string, any>;
  events?: EventType[];
  [key: string]: any;
}

/** elementsMap 条目的宽松形态：与 ComponentEntryType 结构兼容 */
export interface PageElementEntry {
  id: string;
  type: string;
  name: string;
  parentId?: string;
  config?: {
    props?: Record<string, any>;
    events?: EventType[];
    api?: { apiId?: string | null; dictType?: string; [key: string]: any };
    styleSetId?: string;
    [key: string]: any;
  };
  [key: string]: any;
}

/** 样式集目录项（由编辑器传入，未传时只能展示 id） */
export interface PageInspectorStyleSet {
  id: string;
  name: string;
}

// ==================== 结构扫描 ====================

/** 组件树上的一个节点（只含结构与身份，不重复存 config） */
export interface ElementNode {
  id: string;
  type: string;
  name: string;
  /** 根为 1 */
  depth: number;
  parentId?: string;
  /** 挂在父级哪个具名插槽下；默认插槽为 undefined */
  slot?: string;
  childIds: string[];
  /** elementsMap 中是否存在对应条目 */
  registered: boolean;
}

export interface PageScanResult {
  nodes: ElementNode[];
  nodeById: Map<string, ElementNode>;
  /** 顶层节点 id（按 elements 顺序） */
  rootIds: string[];
  /** 树上有、表里没有的组件 id */
  missingMapIds: string[];
  /** 表里有、树上没有的组件 id */
  orphanMapIds: string[];
  /** 树中重复出现的组件 id */
  duplicateIds: string[];
}

// ==================== 引用扫描 ====================

export type ReferenceKind = 'api' | 'variable' | 'dict' | 'styleSet';

/** 一条「页面资产 ← 引用方」记录；同一组件对同一资产只保留一条，多种引用方式合并进 vias */
export interface ReferenceRecord {
  kind: ReferenceKind;
  key: string;
  /** null 表示页面级引用（页面事件 / 页面样式集等） */
  elementId: string | null;
  elementName: string;
  elementType?: string;
  /** 引用方式：数据绑定 / 属性绑定 / 表达式 / 表单字段 / 事件动作 / 元素样式集 / 页面样式集 / 页面事件 */
  vias: string[];
}

// ==================== 依赖 ====================

export type DependencyKind = ReferenceKind;

export interface DependencyItem {
  key: string;
  label: string;
  /** 附加信息：接口的方法与地址、变量的类型与默认值等 */
  meta?: string;
  description?: string;
  /** 资产在页面中是否有定义；false 表示悬空引用 */
  defined: boolean;
  /** 已定义但没有任何引用 */
  unused: boolean;
  references: ReferenceRecord[];
}

export interface DependencyGroup {
  kind: DependencyKind;
  label: string;
  items: DependencyItem[];
  unusedCount: number;
}

// ==================== 指标 ====================

export interface TypeDistributionItem {
  type: string;
  label: string;
  count: number;
}

export interface PageMetrics {
  elementCount: number;
  rootCount: number;
  leafCount: number;
  /** 根为 1；空页面为 0 */
  maxDepth: number;
  /** 直接子组件最多的节点 */
  maxChildren: { count: number; parentName: string; parentType: string } | null;
  containerCount: number;
  formItemCount: number;
  chartCount: number;
  tableCount: number;
  /** 不在内置组件目录中的类型（业务组件 / 自定义组件） */
  customElementCount: number;
  apiCount: number;
  autoLoadApiCount: number;
  variableCount: number;
  dictCount: number;
  eventActionCount: number;
  /** 页面 JSON 的 UTF-8 体积 */
  schemaBytes: number;
  schemaSizeLabel: string;
  typeDistribution: TypeDistributionItem[];
}

// ==================== 检查项 ====================

export type IssueSeverity = 'error' | 'warning' | 'info';
export type IssueCategory = 'structure' | 'reference' | 'binding' | 'config' | 'runtime';

export interface PageIssue {
  id: string;
  severity: IssueSeverity;
  category: IssueCategory;
  title: string;
  detail: string;
  /** 可通过画布定位的组件（页面级问题没有） */
  elementId?: string;
  elementName?: string;
  elementType?: string;
}

export interface IssueCounts {
  error: number;
  warning: number;
  info: number;
  total: number;
}

export type PageHealth = 'good' | 'warning' | 'error';

// ==================== 报告 ====================

export interface PageReport {
  metrics: PageMetrics;
  dependencies: DependencyGroup[];
  issues: PageIssue[];
  issueCounts: IssueCounts;
  health: PageHealth;
}

/** 定位请求：编辑器据此选中组件并滚动到可见区域 */
export interface PageInspectorLocatePayload {
  elementId: string;
  elementType?: string;
}
