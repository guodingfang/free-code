import type { ITableColumn } from '@free-code/plugins/vxe-grid';
import type { AclPermissionOption } from '@/components/AclDialog';
import type {
  KnowledgeCalcMode,
  KnowledgeChunkType,
  KnowledgeDocType,
  KnowledgeGranularity,
  KnowledgeSearchMode,
  KnowledgeSensitivity,
  KnowledgeStatus,
  MetricEnv,
  MetricLinkType,
  MetricSuggestionStatus,
  PageLinkType,
} from '@/api';

type TagType = 'primary' | 'success' | 'warning' | 'info' | 'danger';

export const DOC_TYPE_LABEL: Record<KnowledgeDocType, string> = {
  requirement: '需求',
  design: '设计',
  metric: '指标',
  other: '其他',
};

export const DOC_TYPE_TAG: Record<KnowledgeDocType, TagType> = {
  requirement: 'primary',
  design: 'success',
  metric: 'warning',
  other: 'info',
};

export const DOC_TYPE_OPTIONS = Object.entries(DOC_TYPE_LABEL).map(([value, label]) => ({ value, label }));

export const STATUS_LABEL: Record<KnowledgeStatus, string> = {
  draft: '草稿',
  active: '生效',
  archived: '归档',
};

export const STATUS_TAG: Record<KnowledgeStatus, TagType> = {
  draft: 'info',
  active: 'success',
  archived: 'warning',
};

export const STATUS_OPTIONS = Object.entries(STATUS_LABEL).map(([value, label]) => ({ value, label }));

export const SENSITIVITY_LABEL: Record<KnowledgeSensitivity, string> = {
  public: '公开',
  internal: '内部',
  confidential: '机密',
};

export const SENSITIVITY_TAG: Record<KnowledgeSensitivity, TagType> = {
  public: 'success',
  internal: 'primary',
  confidential: 'danger',
};

/** 普通检索界面不提供 confidential（P0 未接 ACL，后端默认排除） */
export const SEARCH_SENSITIVITY_OPTIONS = [
  { value: 'public', label: '公开' },
  { value: 'internal', label: '内部' },
];

export const SENSITIVITY_OPTIONS = Object.entries(SENSITIVITY_LABEL).map(([value, label]) => ({ value, label }));

export const INGEST_STATUS_LABEL: Record<string, string> = {
  pending: '待处理',
  chunked: '已切块',
  embedded: '已向量化',
  failed: '失败',
};

export const INGEST_STATUS_TAG: Record<string, TagType> = {
  pending: 'info',
  chunked: 'success',
  embedded: 'success',
  failed: 'danger',
};

/** 文档来源：upload 显示文件名，confluence 显示空间 / pageId，yuque 显示知识库 namespace */
export const SOURCE_TYPE_LABEL: Record<string, string> = {
  manual: '手动导入',
  api: '接口导入',
  upload: '文件上传',
  confluence: 'Confluence',
  yuque: '语雀',
};

export const SOURCE_TYPE_TAG: Record<string, TagType> = {
  manual: 'info',
  api: 'primary',
  upload: 'success',
  confluence: 'warning',
  yuque: 'success',
};

/** 列表筛选：单值，不传 = 全部（见对接文档 §5） */
export const SOURCE_TYPE_OPTIONS = Object.entries(SOURCE_TYPE_LABEL).map(([value, label]) => ({ value, label }));

export const CHUNK_TYPE_LABEL: Record<KnowledgeChunkType, string> = {
  requirement: '需求',
  metric_def: '指标定义',
  acceptance: '验收',
  table: '表格',
  narrative: '叙述',
};

export const CHUNK_TYPE_TAG: Record<KnowledgeChunkType, TagType> = {
  requirement: 'primary',
  metric_def: 'warning',
  acceptance: 'success',
  table: 'info',
  narrative: 'info',
};

export const CHUNK_TYPE_OPTIONS = Object.entries(CHUNK_TYPE_LABEL).map(([value, label]) => ({ value, label }));

export const SEARCH_MODE_LABEL: Record<KnowledgeSearchMode, string> = {
  keyword: '关键词',
  hybrid: '混合',
};

/** 切块向量化状态：done 是常态，界面上只给异常态加标记 */
export const EMBEDDING_CHUNK_STATUS_LABEL: Record<string, string> = {
  pending: '未向量化',
  done: '已向量化',
  failed: '向量化失败',
  skipped: '未启用向量化',
};

export const EMBEDDING_CHUNK_STATUS_TAG: Record<string, TagType> = {
  pending: 'warning',
  done: 'success',
  failed: 'danger',
  skipped: 'info',
};

export const CALC_MODE_LABEL: Record<KnowledgeCalcMode, string> = {
  remote: '远程',
  local: '本地',
  metric_service: '指标服务',
};

export const CALC_MODE_OPTIONS = Object.entries(CALC_MODE_LABEL).map(([value, label]) => ({ value, label }));

export const CALC_MODE_DESCRIPTION: Record<KnowledgeCalcMode, string> = {
  remote: '绑定数据源，按字段映射从接口取数',
  local: '在平台内按公式 / 取值引用计算',
  metric_service: '调用外部指标服务获取数值',
};

export const METRIC_FORMULA_MAX_LENGTH = 5000;

export const GRANULARITY_LABEL: Record<KnowledgeGranularity, string> = {
  day: '日',
  month: '月',
  year: '年',
};

export const GRANULARITY_OPTIONS = Object.entries(GRANULARITY_LABEL).map(([value, label]) => ({ value, label }));

export const ENV_LABEL: Record<MetricEnv, string> = {
  test: '测试',
  pre: '预发',
  prod: '生产',
};

/** 环境用标签色区分：生产最醒目，预发次之 */
export const ENV_TAG: Record<MetricEnv, TagType> = {
  test: 'info',
  pre: 'warning',
  prod: 'success',
};

export const ENV_OPTIONS = Object.entries(ENV_LABEL).map(([value, label]) => ({ value, label }));

export const PAGE_LINK_TYPE_LABEL: Record<PageLinkType, string> = {
  implements: '实现',
  mentions: '提及',
  affects: '影响',
};

export const PAGE_LINK_TYPE_OPTIONS = Object.entries(PAGE_LINK_TYPE_LABEL).map(([value, label]) => ({ value, label }));

export const METRIC_LINK_TYPE_LABEL: Record<MetricLinkType, string> = {
  defines: '定义',
  uses: '使用',
  acceptance: '验收',
};

export const METRIC_LINK_TYPE_OPTIONS = Object.entries(METRIC_LINK_TYPE_LABEL).map(([value, label]) => ({
  value,
  label,
}));

export const LINK_TYPE_LABEL: Record<string, string> = {
  ...PAGE_LINK_TYPE_LABEL,
  ...METRIC_LINK_TYPE_LABEL,
  uses: '使用',
};

export const documentColumns: ITableColumn[] = [
  { field: 'title', title: '文档', minWidth: 240, align: 'left', slots: { default: 'title' } },
  { field: 'docType', title: '类型', width: 80, slots: { default: 'docType' } },
  { field: 'sourceType', title: '来源', minWidth: 150, align: 'left', slots: { default: 'sourceType' } },
  { field: 'moduleId', title: '模块', width: 108, slots: { default: 'moduleId' } },
  { field: 'tags', title: '标签', minWidth: 124, align: 'left', slots: { default: 'tags' } },
  { field: 'status', title: '状态', width: 72, slots: { default: 'status' } },
  { field: 'sensitivity', title: '密级', width: 72, slots: { default: 'sensitivity' } },
  { field: 'currentVersion', title: '版本', width: 56 },
  { field: 'chunkCount', title: '切块', width: 56 },
  { field: 'ingestStatus', title: '切块状态', width: 92, slots: { default: 'ingestStatus' } },
  { field: 'updatedAt', title: '更新时间', width: 140, slots: { default: 'updatedAt' } },
  { field: 'action', title: '操作', width: 120, fixed: 'right', slots: { default: 'action' } },
];

export const metricColumns: ITableColumn[] = [
  { field: 'name', title: '指标', minWidth: 220, align: 'left', slots: { default: 'name' } },
  { field: 'moduleId', title: '模块', width: 130, slots: { default: 'moduleId' } },
  { field: 'calcMode', title: '计算方式', width: 100, slots: { default: 'calcMode' } },
  { field: 'unit', title: '单位', width: 80 },
  { field: 'granularity', title: '粒度', width: 70, slots: { default: 'granularity' } },
  { field: 'dimensions', title: '维度', minWidth: 160, slots: { default: 'dimensions' } },
  { field: 'status', title: '状态', width: 80, slots: { default: 'status' } },
  { field: 'updatedAt', title: '更新时间', width: 140, slots: { default: 'updatedAt' } },
  { field: 'action', title: '操作', width: 200, fixed: 'right', slots: { default: 'action' } },
];

export const METRIC_SUGGESTION_STATUS_LABEL: Record<MetricSuggestionStatus, string> = {
  pending: '待建',
  created: '已创建',
  ignored: '已忽略',
};

export const METRIC_SUGGESTION_STATUS_TAG: Record<MetricSuggestionStatus, TagType> = {
  pending: 'warning',
  created: 'success',
  ignored: 'info',
};

/** 后端缺省只看 pending，created / ignored 需要显式切换 */
export const METRIC_SUGGESTION_STATUS_OPTIONS = (
  Object.keys(METRIC_SUGGESTION_STATUS_LABEL) as MetricSuggestionStatus[]
).map((value) => ({ value, label: METRIC_SUGGESTION_STATUS_LABEL[value] }));

export const metricSuggestionColumns: ITableColumn[] = [
  { field: 'name', title: '候选指标', minWidth: 220, align: 'left', slots: { default: 'name' } },
  { field: 'documentTitle', title: '来源文档', minWidth: 200, align: 'left', slots: { default: 'documentTitle' } },
  { field: 'definitionSnippet', title: '证据', minWidth: 320, align: 'left', slots: { default: 'evidence' } },
  { field: 'confidence', title: '置信度', width: 150, slots: { default: 'confidence' } },
  { field: 'frequency', title: '出现次数', width: 88, align: 'right', slots: { default: 'frequency' } },
  { field: 'status', title: '状态', width: 80, slots: { default: 'status' } },
  { field: 'createdAt', title: '抽取时间', width: 140, slots: { default: 'createdAt' } },
  { field: 'action', title: '操作', width: 210, fixed: 'right', slots: { default: 'action' } },
];

/** 置信度分档：高 / 中 / 低（≥0.85 / 0.70–0.85 / <0.70） */
export function metricConfidenceLevel(confidence: number | null | undefined) {
  if (typeof confidence !== 'number') return null;
  if (confidence >= 0.85) return { label: '高', type: 'success' as const, fillClass: 'bg-success' };
  if (confidence >= 0.7) return { label: '中', type: 'warning' as const, fillClass: 'bg-warning' };
  return { label: '低', type: 'danger' as const, fillClass: 'bg-danger' };
}

export const JOB_STATUS_LABEL: Record<string, string> = {
  running: '运行中',
  succeeded: '成功',
  failed: '失败',
  queued: '排队中',
  waiting_confirm: '待确认',
};

export const JOB_STATUS_TAG: Record<string, TagType> = {
  running: 'primary',
  succeeded: 'success',
  failed: 'danger',
  queued: 'info',
  waiting_confirm: 'warning',
};

export const JOB_TYPE_LABEL: Record<string, string> = {
  ingest: '文档导入',
  reindex: '重建切块',
  page_index: '页面索引',
  embed: '向量化',
  plan: '生成计划',
  generate: '生成页面',
  repair: '修复',
  confluence_sync: 'Confluence 同步',
};

/** synced_partial 的任务状态仍是 succeeded：列表里要看得出「部分成功」，不能按失败标红 */
export const JOB_STAGE_LABEL: Record<string, string> = {
  chunked: '已切块',
  indexed: '已索引',
  embedded: '已向量化',
  synced: '同步完成',
  synced_partial: '部分成功',
};

export const JOB_STAGE_TAG: Record<string, TagType> = {
  synced: 'success',
  synced_partial: 'warning',
};

export const COMPONENT_SOURCE_LABEL: Record<string, string> = {
  system: '系统',
  business: '业务',
  composite: '组合',
};

export const COMPONENT_SOURCE_TAG: Record<string, TagType> = {
  system: 'info',
  business: 'primary',
  composite: 'warning',
};

/** confidence 是死字段（derived 恒为 0.3），契约可信度只能由 schemaSource 表达 */
export const SCHEMA_SOURCE_LABEL: Record<string, string> = {
  derived: '机器派生',
  registry: '注册表导入',
  manual: '人工维护',
};

export const SCHEMA_SOURCE_TAG: Record<string, TagType> = {
  derived: 'info',
  registry: 'primary',
  manual: 'success',
};

export const SCHEMA_SOURCE_HINT: Record<string, string> = {
  derived: '由组件描述符自动派生，字段未经人工确认',
  registry: '来自组件注册表',
  manual: '已人工确认，sync 不会覆盖',
};

export const SCHEMA_SOURCE_EMPTY_HINT = 'composite 组件无描述符';

export const pageIndexColumns: ITableColumn[] = [
  { field: 'pageName', title: '页面', minWidth: 260, align: 'left', slots: { default: 'pageName' } },
  { field: 'moduleId', title: '模块', width: 110, slots: { default: 'moduleId' } },
  { field: 'publishedVersion', title: '发布版本', width: 96, slots: { default: 'publishedVersion' } },
  { field: 'componentCount', title: '组件', width: 76, align: 'right', slots: { default: 'componentCount' } },
  { field: 'summary', title: '索引摘要', minWidth: 320, align: 'left', slots: { default: 'summary' } },
  { field: 'lastIndexedAt', title: '最后索引', width: 140, slots: { default: 'lastIndexedAt' } },
  { field: 'action', title: '操作', width: 128, fixed: 'right', slots: { default: 'action' } },
];

export const componentColumns: ITableColumn[] = [
  { field: 'type', title: '组件', minWidth: 250, align: 'left', slots: { default: 'type' } },
  { field: 'groupName', title: '分组 / 来源', width: 140, slots: { default: 'groupName' } },
  { field: 'semanticDesc', title: '语义描述', minWidth: 300, align: 'left', slots: { default: 'semanticDesc' } },
  { field: 'schemaVersion', title: '契约', width: 170, slots: { default: 'schemaVersion' } },
  { field: 'syncedAt', title: '同步时间', width: 140, slots: { default: 'syncedAt' } },
  { field: 'action', title: '操作', width: 80, fixed: 'right', slots: { default: 'action' } },
];

export const jobColumns: ITableColumn[] = [
  { field: 'jobType', title: '任务', minWidth: 240, align: 'left', slots: { default: 'jobType' } },
  { field: 'status', title: '状态', width: 96, slots: { default: 'status' } },
  { field: 'stage', title: '阶段', width: 110, slots: { default: 'stage' } },
  { field: 'username', title: '操作人', width: 100, slots: { default: 'username' } },
  { field: 'latencyMs', title: '耗时', width: 100, align: 'right', slots: { default: 'latencyMs' } },
  { field: 'startedAt', title: '开始时间', minWidth: 130, slots: { default: 'startedAt' } },
  { field: 'finishedAt', title: '结束时间', minWidth: 130, slots: { default: 'finishedAt' } },
  { field: 'action', title: '操作', width: 80, fixed: 'right', slots: { default: 'action' } },
];

export const TASK_TYPE_LABEL: Record<string, string> = {
  document_import: '文档导入',
  document_reindex: '文档重建',
  document_ocr: 'OCR 识别',
  embedding_rebuild: '向量重建',
  page_index_rebuild: '页面索引重建',
  /** 后端自建（前端不 enqueue），只用于任务列表展示与筛选 */
  yuque_sync: '语雀同步',
};

/** 颜色按后端约定：蓝 / 橙 / 绿 / 红 / 灰 */
export const TASK_STATUS_LABEL: Record<string, string> = {
  queued: '排队中',
  running: '运行中',
  succeeded: '成功',
  failed: '失败',
  cancelled: '已取消',
};

export const TASK_STATUS_TAG: Record<string, TagType> = {
  queued: 'primary',
  running: 'warning',
  succeeded: 'success',
  failed: 'danger',
  cancelled: 'info',
};

export const TASK_STAGE_LABEL: Record<string, string> = {
  running: '运行中',
  importing: '导入中',
  reindexing: '重建中',
  embedding: '向量化',
  indexing: '索引中',
  finalizing: '收尾',
  done: '完成',
  cancelled: '已取消',
};

/**
 * OCR 任务的 stage 带进度（`ocr:preparing` → `ocr:3/8` → `ocr:finalizing`），
 * 直接查表查不到；这里拆前缀，纯数字的进度段原样保留（`文字识别 3/8`）。
 */
const OCR_STAGE_TEXT: Record<string, string> = {
  preparing: '准备中',
  chunking: '切块中',
  finalizing: '收尾中',
};

export function taskStageLabel(stage: string): string {
  if (!stage) return '—';
  if (stage.startsWith('ocr:')) {
    const detail = stage.slice(4);
    return `文字识别·${OCR_STAGE_TEXT[detail] || detail}`;
  }
  return TASK_STAGE_LABEL[stage] || stage;
}

export const TASK_STATUS_OPTIONS = Object.entries(TASK_STATUS_LABEL).map(([value, label]) => ({ value, label }));
export const TASK_TYPE_OPTIONS = Object.entries(TASK_TYPE_LABEL).map(([value, label]) => ({ value, label }));

export const taskColumns: ITableColumn[] = [
  { field: 'taskType', title: '任务', minWidth: 230, align: 'left', slots: { default: 'taskType' } },
  { field: 'bizId', title: '业务 ID', minWidth: 170, align: 'left', slots: { default: 'bizId' } },
  { field: 'status', title: '状态', width: 96, slots: { default: 'status' } },
  { field: 'progress', title: '进度', width: 160, slots: { default: 'progress' } },
  { field: 'stage', title: '阶段', width: 88, slots: { default: 'stage' } },
  { field: 'attempts', title: '尝试', width: 72, align: 'right', slots: { default: 'attempts' } },
  { field: 'operator', title: '操作人', width: 100, slots: { default: 'operator' } },
  { field: 'createdAt', title: '创建时间', minWidth: 130, slots: { default: 'createdAt' } },
  { field: 'updatedAt', title: '更新时间', minWidth: 130, slots: { default: 'updatedAt' } },
  { field: 'action', title: '操作', width: 140, fixed: 'right', slots: { default: 'action' } },
];

/** 详情面板可选的每页条数：切块动辄上百条，10 条一页翻起来太碎 */
export const DETAIL_PAGE_SIZES = [20, 50, 100];

/** 文档 ACL 只有两档：edit 同时包含查看（见 P2 权限改动清单 3.1） */
export const DOCUMENT_ACL_OPTIONS: AclPermissionOption[] = [
  { value: 'view', label: '查看', tag: 'info' },
  { value: 'edit', label: '编辑', tag: 'primary' },
];
