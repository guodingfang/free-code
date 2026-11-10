/**
 * P1 规划数据结构；后端 Long 序列化为字符串，`citations[].chunkId` 比较前统一 String()。
 */

export type PlanConfidence = 'high' | 'medium' | 'low';

export interface PagePlanComponent {
  type: string;
  name?: string;
  purpose?: string;
}

export interface PagePlanDataBinding {
  /** 页面内联接口（来自参考页面）；与 dataSourceCode 可能只出现一个 */
  apiId?: string;
  /** 管理端数据源编码 */
  dataSourceCode?: string;
  fields?: string[];
  dictTypes?: string[];
  variableCodes?: string[];
  metricCodes?: string[];
}

export interface PagePlanSection {
  id: string;
  title: string;
  intent?: string;
  components?: PagePlanComponent[];
  dataBindings?: PagePlanDataBinding[];
  interactions?: string[];
  citations?: string[];
}

export interface PagePlanCitation {
  chunkId: string | number;
  documentTitle?: string;
  reason?: string;
}

export interface PagePlan {
  summary?: string | null;
  /** 后端保证非空数组 */
  sections: PagePlanSection[];
  citations?: PagePlanCitation[];
  risks?: string[];
  openQuestions?: string[];
  confidence?: PlanConfidence;
}

/** `POST /ai/page/plan` 的响应：Plan 本身 + 草稿 ID + 知识检索状态 */
export interface PagePlanVO extends PagePlan {
  planId: string;
  /** 上一版草稿 ID；首次规划为 null */
  parentPlanId?: string | null;
  /** 规划轮次，首次为 1 */
  round?: number;
  conversationId?: string | null;
  /** 完整 Plan，确认时回传这个对象（整份覆盖） */
  plan: PagePlan;
  warnings: string[];
  mode?: 'keyword' | 'hybrid';
  vectorUsed?: boolean;
  fallback?: boolean;
}

export interface PagePlanKnowledgeFilters {
  moduleId?: number | string;
  pageId?: number | string;
  metricCodes?: string[];
  sensitivity?: string[];
  status?: string[];
  docType?: string;
  tags?: string[];
  ownerId?: number | string;
  chunkTypes?: string[];
}

export interface PagePlanContext {
  pageId?: string;
  moduleId?: string;
  pageSchema?: Record<string, unknown>;
  knowledgeFilters?: PagePlanKnowledgeFilters;
  componentCatalog?: Array<{ type: string; name?: string }>;
  locale?: string;
}

export interface PagePlanRequest {
  /** 首次规划的需求原文；再规划时可选，作为额外指令 */
  message?: string;
  /** 再规划时传上一版草稿 ID */
  planId?: string;
  /** 用户在卡片上编辑后的 Plan；不传则后端用草稿里的 planJson */
  basePlan?: PagePlan;
  /** 与上一版 openQuestions 同序；空串表示未回答 */
  answers?: string[];
  /** 其他补充要求 */
  feedback?: string;
  /** 只用于带历史，不会新建会话 */
  conversationId?: string;
  context?: PagePlanContext;
}

export interface PagePlanDecisionResult {
  planId: string;
  status: 'confirmed' | 'rejected';
}

export interface ValidationIssue {
  code: string;
  path?: string;
  elementId?: string;
  message: string;
}

/** `done.result.validation`：后端对页面场景的「结构 + 引用」校验 */
export interface PageValidationResult {
  validated: boolean;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
  /** 有 props 契约的组件类型数 / 出现的组件类型总数，只提示校验强度 */
  catalogCoverage?: PlanConfidence;
}

export interface PageGenerateRequest {
  planId?: string;
  plan?: PagePlan;
  conversationId?: string;
  pageId?: string;
  pageSchema?: Record<string, unknown>;
  componentCatalog?: Array<{ type: string; name?: string }>;
  message?: string;
  locale?: string;
}
