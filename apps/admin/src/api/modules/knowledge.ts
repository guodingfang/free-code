import type { ApiContract, ApiResponse, ComponentCapabilityVO } from '@free-code/types';
import type { AxiosProgressEvent } from 'axios';
import { ApiError, isApiResponse, resolveApiUrl, unwrap } from '@free-code/utils';
import { requestClient } from '@/api/request';
import type { WirePage } from '../normalize';
import { withTotal } from '../normalize';

/** 知识域枚举见 docs/需求文档与AI动态搭建-后端契约补充清单.md §11.3（后端最终值）。 */
export type KnowledgeDocType = 'requirement' | 'design' | 'metric' | 'other';
export type KnowledgeStatus = 'draft' | 'active' | 'archived';
export type KnowledgeSensitivity = 'public' | 'internal' | 'confidential';
export type KnowledgeIngestStatus = 'pending' | 'chunked' | 'embedded' | 'failed';
export type KnowledgeSourceType = 'manual' | 'api' | 'upload' | 'confluence' | 'yuque';
export type KnowledgeChunkType = 'requirement' | 'metric_def' | 'acceptance' | 'table' | 'narrative';
export type KnowledgeCalcMode = 'remote' | 'local' | 'metric_service';
export type KnowledgeGranularity = 'day' | 'month' | 'year';
export type KnowledgeLinkTargetType = 'document' | 'page' | 'metric' | 'dataSource';
export type PageLinkType = 'implements' | 'mentions' | 'affects';
export type MetricLinkType = 'defines' | 'uses' | 'acceptance';
export type MetricEnv = 'test' | 'pre' | 'prod';
/** keyword：纯关键词；hybrid：向量 + 关键词融合，向量不可用时后端自动退回 keyword */
export type KnowledgeSearchMode = 'keyword' | 'hybrid';

export interface DocumentItem {
  id: string;
  code: string;
  title: string;
  docType: KnowledgeDocType;
  sourceType: KnowledgeSourceType;
  /** upload=原始文件名；confluence=pageId；yuque=docId（语雀改标题会改 slug，docId 才稳定）；manual / api 为 null */
  sourceRef: string | null;
  /** confluence=spaceKey；yuque=namespace（如 odbrqo/iy538z）；其他来源为 null */
  sourceSpace: string | null;
  /** upload=文件内容 hash 前 16 位；confluence=页面版本号；yuque=content_updated_at */
  sourceVersion: string | null;
  moduleId: string | null;
  status: KnowledgeStatus;
  sensitivity: KnowledgeSensitivity;
  ownerId: string | null;
  ownerName: string | null;
  tags: string[];
  currentVersion: number;
  chunkCount: number;
  charCount: number;
  ingestStatus: KnowledgeIngestStatus;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentVersion {
  id: string;
  documentId: string;
  version: number;
  contentHash: string;
  charCount: number;
  headingCount: number;
  chunkCount: number;
  parserVersion: string;
  chunkerVersion: string;
  ingestStatus: KnowledgeIngestStatus;
  errorMessage: string | null;
  /** 页数；非 OCR 文档为 null */
  pageCount: number | null;
  /** true 才有「查看原页」；非 OCR 文档没有原件 */
  hasOriginal: boolean | null;
  operatorId: string | null;
  operator: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentChunk {
  id: string;
  chunkNo: number;
  chunkType: KnowledgeChunkType;
  headingPath: string;
  text: string;
  textLen: number;
  truncated: boolean;
  metricCodes: string[];
  embeddingStatus: string;
  /** OCR 文档才有：该切块覆盖的页区间（1 起）；非 OCR 文档为 null */
  pageStart: number | null;
  pageEnd: number | null;
}

export interface DocumentPageLink {
  id: string;
  documentId: string;
  docVersion: number | null;
  pageId: string;
  pageName: string | null;
  pageVersion: number | null;
  relationType: string;
  confidence: number | null;
  source: string;
  stale: boolean;
  staleReason: 'missing' | 'unreachable' | null;
  createdAt: string;
}

export interface DocumentMetricLink {
  id: string;
  documentId: string;
  docVersion: number | null;
  metricId: string;
  metricCode: string;
  metricName: string;
  relationType: string;
  evidenceChunkId: string | null;
  createdAt: string;
}

export interface DocumentDetail extends Omit<DocumentItem, 'currentVersion'> {
  /** detail 里是完整版本对象，不是 list 的版本号 */
  currentVersion: DocumentVersion;
  versions: DocumentVersion[];
  chunks: DocumentChunk[];
  pageLinks: DocumentPageLink[];
  metricLinks: DocumentMetricLink[];
}

export interface DocumentImportResult {
  documentId: string;
  code: string;
  version: number;
  charCount: number;
  headingCount: number;
  chunkCount: number;
  ingestStatus: KnowledgeIngestStatus;
  errorMessage: string | null;
  sourceType: KnowledgeSourceType;
  sourceRef: string | null;
  /** confluence=spaceKey；yuque=namespace；upload / manual 为 null */
  sourceSpace: string | null;
  sourceVersion: string | null;
  /** 内容未变化：没有创建新版本，version 为原版本号 */
  unchanged: boolean;
  /** 异步 OCR 任务 id；同步路径为 null */
  taskId: string | null;
  /** true 表示正文还在识别中，需轮询 taskId；同步路径为 false / null */
  ocrPending: boolean | null;
  /** 页数；**目前只有异步路径有值**，同步 OCR 为 null（用 chunks 最大 pageEnd 兜底） */
  pageCount: number | null;
}

export interface DocumentListQuery {
  page: number;
  pageSize: number;
  moduleId?: string;
  docType?: KnowledgeDocType;
  status?: KnowledgeStatus;
  sensitivity?: KnowledgeSensitivity;
  /** 单值来源筛选；不传 = 全部，不支持多选 */
  sourceType?: KnowledgeSourceType;
  keyword?: string;
  tag?: string;
  ownerId?: string;
}

export interface DocumentUpdatePayload {
  id: string;
  title?: string;
  moduleId?: string;
  docType?: KnowledgeDocType;
  tags?: string[];
  sensitivity?: KnowledgeSensitivity;
  status?: KnowledgeStatus;
}

/** 上传接口的元数据：全部可选，标题留空时由后端按解析结果 / 文件名决定 */
export interface DocumentUploadPayload {
  file: File;
  /** 追加版本到已有文档；不传则永远新建文档（不会按文件名去重） */
  documentId?: string;
  title?: string;
  moduleId?: string;
  docType?: KnowledgeDocType;
  sensitivity?: KnowledgeSensitivity;
  tags?: string[];
  /** auto（默认）/ force / off；图片与扫描件才会用到 */
  ocr?: KnowledgeOcrMode;
  /** true 强制走异步 OCR，缺省按页数自动判断 */
  async?: boolean;
}

export interface ConfluenceImportPayload {
  /** 与 pageId 二选一；host 必须在后端白名单内 */
  pageUrl?: string;
  pageId?: string;
  moduleId?: string;
  docType?: KnowledgeDocType;
  tags?: string[];
  sensitivity?: KnowledgeSensitivity;
}

export interface ConfluenceSyncPayload {
  spaceKey: string;
  label?: string;
  /** 从上游分页游标 start 起最多扫描多少页；1–200，默认 50，超上限返回 1001 */
  limit?: number;
  /** 上游分页游标，默认 0；续扫时传上一次响应里的 nextStart */
  start?: number;
  moduleId?: string;
  docType?: KnowledgeDocType;
  tags?: string[];
  sensitivity?: KnowledgeSensitivity;
  failFast?: boolean;
  archiveMissing?: boolean;
}

export interface ConfluenceSyncResult {
  spaceKey: string;
  scanned: number;
  created: number;
  updated: number;
  unchanged: number;
  failed: number;
  archived: number;
  /** true 表示空间还有下一页未处理，可再次同步 */
  truncated: boolean;
  /** 下一次同步的 start 游标；truncated=false 时为 null。不要用 start + limit 推算 */
  nextStart: number | null;
  /** "pageId: 原因"，最多 50 条，已脱敏 */
  errors: string[];
  errorsTruncated: boolean;
  jobId: string;
  costMs: number;
}

/** OCR 三档：auto 走文本层优先、force 强制识别、off 禁用并用图片报 1203 */
export type KnowledgeOcrMode = 'auto' | 'force' | 'off';

/** OCR 可用性探测：进上传页拉一次即可（后端结果缓存 30 秒） */
export interface OcrStatus {
  enabled: boolean;
  configured: boolean;
  /** 引擎可达性；false 时入口也要置灰 */
  reachable: boolean;
  engine: string | null;
  version: string | null;
  model: string | null;
  /** 不可用原因，可直接做 tooltip */
  reason: string | null;
  maxPages: number;
  /** 超过这个页数的扫描件会自动转异步 */
  maxSyncPages: number;
  maxImageBytes: number;
  minConfidence: number;
  dpi: number;
  /** false 时没有页码溯源（切块 pageStart 为空） */
  pageMarkers: boolean;
}

/** 只读探测：不发起上游请求，也不返回 Cookie */
export interface YuqueStatus {
  /** 配置开关 */
  enabled: boolean;
  /** 必需配置齐备（base-url / cookie / host-allowlist / host 命中） */
  configured: boolean;
  /** configured=false 时的中文原因，可直接展示 */
  reason: string | null;
  baseUrlHost: string | null;
  allowedHosts: string[];
  /** 当前同步的知识库，可展示为「当前库」 */
  namespace: string | null;
  /** 未显式配置时为 null（同步时由服务端自动解析），不是错误 */
  bookId: number | null;
  /** 当前限定的目录节点；null 表示整库 */
  tocRootUuid: string | null;
}

/** 三选一：docUrl 优先，其解析出的 namespace / slug 会覆盖请求里的同名字段 */
export interface YuqueImportPayload {
  docUrl?: string;
  slug?: string;
  docId?: string;
  /** 传 docUrl 时忽略 */
  namespace?: string;
  moduleId?: string;
  docType?: KnowledgeDocType;
  tags?: string[];
  sensitivity?: KnowledgeSensitivity;
}

export interface YuqueSyncPayload {
  namespace?: string;
  /** 只同步该目录节点子树；不传用服务端配置 */
  tocRootUuid?: string;
  /** 本次最多处理文档数，1–max-docs-per-sync（默认 200），超上限返回 1001 */
  limit?: number;
  /** 起始偏移，默认 0；续扫时取上一次响应的 nextStart，不要自己算 start + limit */
  start?: number;
  moduleId?: string;
  docType?: KnowledgeDocType;
  tags?: string[];
  sensitivity?: KnowledgeSensitivity;
  failFast?: boolean;
  /** 分批续扫时服务端永远不归档，不要暴露给用户 */
  archiveMissing?: boolean;
}

export interface YuqueSyncResult {
  namespace: string;
  bookId: number;
  tocRootUuid: string | null;
  /** 本次实际处理数（受 limit 约束） */
  scanned: number;
  /** 子树内文档总数，用来展示「已处理 N / 共 M」 */
  total: number;
  created: number;
  updated: number;
  unchanged: number;
  /** 格式不支持 Markdown / 正文为空 */
  skipped: number;
  failed: number;
  archived: number;
  truncated: boolean;
  nextStart: number | null;
  /** "标题(slug): 原因"，最多 50 条 */
  skips: string[];
  /** 失败明细，最多 50 条，已脱敏 */
  errors: string[];
  /** skips / errors 是否被截断 */
  detailsTruncated: boolean;
  jobId: string;
  costMs: number;
}

/** 只读探测：不发起上游请求，也不返回 token */
export interface ConfluenceStatus {
  enabled: boolean;
  /** 开关已开且 base-url / token / host-allowlist 都配置齐全 */
  configured: boolean;
  /** configured=false 时的中文原因，可直接展示 */
  reason: string | null;
  baseUrlHost: string | null;
  allowedHosts: string[];
}

export interface MetricItem {
  id: string;
  code: string;
  name: string;
  definition: string;
  unit: string;
  calcMode: KnowledgeCalcMode;
  formulaRef: string | null;
  granularity: KnowledgeGranularity | null;
  dimensions: string[];
  moduleId: string | null;
  ownerId: string | null;
  ownerName: string | null;
  status: KnowledgeStatus;
  createdAt: string;
  updatedAt: string;
}

export interface MetricDataSource {
  id: string;
  metricId: string;
  dataSourceId: string;
  dataSourceCode: string | null;
  fieldMapping: Record<string, string> | null;
  fieldMappings: FieldMapping[];
  env: MetricEnv;
  priority: number;
  status: number;
  createdAt: string;
  updatedAt: string;
}

export interface MetricDetail extends MetricItem {
  dataSources: MetricDataSource[];
}

export interface MetricListQuery {
  page: number;
  pageSize: number;
  keyword?: string;
  moduleId?: string;
  status?: KnowledgeStatus;
  calcMode?: KnowledgeCalcMode;
}

export interface MetricWritePayload {
  code: string;
  name: string;
  definition?: string;
  unit?: string;
  calcMode?: KnowledgeCalcMode;
  formulaRef?: string | null;
  granularity?: KnowledgeGranularity | null;
  dimensions?: string[];
  moduleId?: string | null;
  status?: KnowledgeStatus;
}

export type MetricSuggestionStatus = 'pending' | 'created' | 'ignored';

/** 文档正文里抽出的候选指标名：只是线索，创建后才会产生正式指标 */
export interface MetricSuggestionVO {
  id: string;
  documentId: string;
  documentTitle: string | null;
  docVersion: number | null;
  chunkId: string | null;
  name: string;
  unitHint: string | null;
  definitionSnippet: string | null;
  /** 0–1 的小数，不是百分数 */
  confidence: number | null;
  frequency: number | null;
  status: MetricSuggestionStatus;
  metricId: string | null;
  createdAt: string | null;
}

export interface MetricSuggestionListDTO {
  documentId?: string;
  status?: MetricSuggestionStatus;
  keyword?: string;
  page?: number;
  pageSize?: number;
}

export interface MetricSuggestionCreateDTO {
  id: string;
  code?: string;
  name?: string;
  unit?: string;
  definition?: string;
  calcMode?: KnowledgeCalcMode;
  granularity?: KnowledgeGranularity;
  dimensions?: string[];
}

export interface MetricSuggestionRebuildResult {
  extracted: number;
  created: number;
  updated: number;
  skipped: number;
}

/** 批量创建逐条处理，单条失败不影响其它；已创建的候选进 skipped */
export interface MetricSuggestionBatchCreateResult {
  created: Array<{ suggestionId: string; metricId: string; code: string; name: string }>;
  skipped: Array<{ suggestionId: string; metricId: string | null; reason: string }>;
  failed: Array<{ suggestionId: string; message: string }>;
}

/** 已创建指标的候选不能移除，批量时进 skipped */
export interface MetricSuggestionBatchDeleteResult {
  deleted: number;
  skipped: string[];
  failed: Array<{ suggestionId: string; message: string }>;
}

export interface SearchHit {
  chunkId: string;
  documentId: string;
  documentCode: string;
  documentTitle: string;
  version: number;
  chunkNo: number;
  chunkType: KnowledgeChunkType;
  headingPath: string;
  snippet: string;
  highlights: string[];
  textLen: number;
  metricCodes: string[];
  sensitivity: KnowledgeSensitivity;
  score: number;
  /** OCR 文档才有：命中位置的起始页 / 结束页（1 起） */
  pageNo: number | null;
  pageEnd: number | null;
}

export interface SearchResult {
  query: string;
  mode: KnowledgeSearchMode;
  /** 本次是否真的用了向量召回；false 时不要展示「语义检索」 */
  vectorUsed: boolean;
  /** keyword 模式是全量命中数；hybrid 模式是融合候选数（后端上限 100） */
  total: number;
  list: SearchHit[];
  citations: Array<{
    chunkId: string;
    documentId: string;
    documentTitle: string;
    version: number;
    headingPath: string;
    snippet: string;
    score: number;
    /** OCR 文档才有：起始页（1 起） */
    pageNo: number | null;
  }>;
  /** 降级或无命中：hybrid + vectorUsed=false = 已退回关键词 */
  fallback: boolean;
}

export interface SearchPayload {
  query: string;
  /** 缺省 keyword；只接受 keyword / hybrid，其它值后端返回 1001 */
  mode?: KnowledgeSearchMode;
  filters?: {
    moduleId?: string;
    pageId?: string;
    metricCodes?: string[];
    sensitivity?: KnowledgeSensitivity[];
    status?: KnowledgeStatus[];
    chunkTypes?: KnowledgeChunkType[];
    docType?: KnowledgeDocType;
    tags?: string[];
    ownerId?: string;
  };
  page: number;
  pageSize: number;
}

export interface FieldMapping {
  sourcePath: string;
  metricField: string;
  transform?: string | null;
}

export interface LinkItem {
  id: string;
  sourceType: KnowledgeLinkTargetType;
  sourceId: string;
  sourceName: string | null;
  targetType: KnowledgeLinkTargetType;
  targetId: string;
  targetName: string | null;
  linkType: string;
  evidenceChunkId: string | null;
  env: MetricEnv | null;
  priority: number | null;
  fieldMappings: FieldMapping[] | null;
  stale: boolean;
  staleReason: 'missing' | 'unreachable' | null;
  createdAt: string;
}

export interface LinkListQuery {
  sourceType: KnowledgeLinkTargetType;
  sourceId: string;
  targetType?: KnowledgeLinkTargetType;
  linkType?: string;
}

export interface PageIndexItem {
  id: string;
  pageId: string;
  pageName: string;
  moduleId: string | null;
  publishedVersion: number | string | null;
  schemaHash: string;
  summary: string;
  elementTypes: string[];
  apiCodes: string[];
  dictTypes: string[];
  variableCodes: string[];
  dataSourceCodes: string[];
  componentCount: number;
  lastIndexedAt: string;
}

export interface PageIndexListQuery {
  page: number;
  pageSize: number;
  keyword?: string;
  moduleId?: string;
}

export interface PageIndexRebuildPayload {
  pageId: string;
  env?: MetricEnv;
  /** 不传时后端按 env 回查 free-page 的发布快照 */
  schema?: unknown;
  force?: boolean;
}

export interface PageIndexRebuildResult {
  pageId?: string;
  changed: boolean;
  schemaHash?: string;
  componentCount?: number;
  publishedVersion?: number | string;
  lastIndexedAt?: string;
}

export type ComponentSource = 'system' | 'business' | 'composite' | string;

/** 列表刻意不返回契约明细（体积），详情再拉 */
export type ComponentCapabilityItem = ComponentCapabilityVO;

export interface PropDescriptor {
  path: string[];
  control?: string;
  type: 'string' | 'number' | 'boolean' | 'array' | 'object' | 'unknown';
  label?: string;
  group?: string;
  help?: string;
  enum?: unknown[];
  default?: unknown;
  binding?: boolean;
  opaque?: boolean;
}

export interface ComponentCapabilityDetail extends ComponentCapabilityItem {
  propsSchema: Record<string, PropDescriptor> | null;
  eventsSchema: Record<string, unknown> | null;
  slotsSchema: Record<string, unknown> | null;
  bindingSchema: Record<string, unknown> | null;
  styleDefaults: Record<string, unknown> | null;
  examples: Array<Record<string, unknown>> | null;
}

export interface ComponentListQuery {
  page: number;
  pageSize: number;
  keyword?: string;
  groupName?: string;
  source?: string;
}

export interface ComponentSyncResult {
  fetched: number;
  created: number;
  updated: number;
  skipped: number;
  withContract: number;
  syncedAt: string;
}

export interface JobItem {
  id: string;
  jobType: string;
  bizId: string | null;
  status: 'running' | 'succeeded' | 'failed' | string;
  stage: string | null;
  userId: string | null;
  username: string | null;
  moduleId: string | null;
  pageId: string | null;
  inputRef: string | null;
  outputRef: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  attempts: number;
  tokenIn: number;
  tokenOut: number;
  latencyMs: number | null;
  startedAt: string | null;
  finishedAt: string | null;
  createdAt: string;
}

export interface JobListQuery {
  page: number;
  pageSize: number;
  jobType?: string;
  status?: string;
  moduleId?: string;
  pageId?: string;
  userId?: string;
}

export interface PageLinkBindPayload {
  documentId: string;
  pageId: string;
  linkType: PageLinkType;
  pageVersion?: number | null;
}

export interface MetricLinkBindPayload {
  documentId: string;
  metricId: string;
  linkType: MetricLinkType;
  evidenceChunkId?: string | null;
}

export interface DataSourceLinkBindPayload {
  metricId: string;
  dataSourceId: string;
  env: MetricEnv;
  priority: number;
  fieldMappings: FieldMapping[];
}

export async function getDocumentListApi(query: DocumentListQuery) {
  const page = await requestClient.post<WirePage<DocumentItem>>('/knowledge/documents/list', query);
  return withTotal(page);
}

/**
 * 上传 / Confluence 用 body 模式自行判 code：这两个场景要按业务码分流（1201 不可用、同步部分成功等），
 * 走默认 data 模式会先被全局拦截器弹一条通用报错，前端拿不到「静默失败」的机会。
 */
async function unwrapBody<T>(request: Promise<ApiResponse<T>>): Promise<T> {
  return unwrap(await request);
}

const UPLOAD_TIMEOUT = 300_000;
const CONFLUENCE_IMPORT_TIMEOUT = 180_000;
/** 同步是同步接口：50 页全部命中上游 15s 超时的最坏耗时约 750s，按后端答复放大到 15 分钟 */
export const CONFLUENCE_SYNC_TIMEOUT = 900_000;
/** 语雀单篇导入实测 1–2 秒，留足上游首包与切块时间 */
const YUQUE_IMPORT_TIMEOUT = 180_000;
/** 语雀 sync limit=200 实测约 3 分钟/批；文档要求前端请求超时 ≥10 分钟 */
export const YUQUE_SYNC_TIMEOUT = 900_000;

export async function uploadDocumentApi(
  payload: DocumentUploadPayload,
  options: { onUploadProgress?: (event: AxiosProgressEvent) => void } = {},
) {
  // part 名必须是 file；tags 由 FileUploader 拆成重复 part
  return unwrapBody(
    requestClient.upload<ApiResponse<DocumentImportResult>>(
      '/knowledge/documents/upload',
      {
        file: payload.file,
        documentId: payload.documentId,
        title: payload.title,
        moduleId: payload.moduleId,
        docType: payload.docType,
        sensitivity: payload.sensitivity,
        tags: payload.tags,
        // 不传 ocr 后端按 auto 处理；async=true 强制异步，缺省按页数自动判断
        ocr: payload.ocr,
        async: payload.async,
      },
      {
        responseReturn: 'body',
        timeout: UPLOAD_TIMEOUT,
        onUploadProgress: options.onUploadProgress,
      },
    ),
  );
}

export async function importConfluencePageApi(payload: ConfluenceImportPayload) {
  return unwrapBody(
    requestClient.post<ApiResponse<DocumentImportResult>>('/knowledge/documents/confluence/import', payload, {
      responseReturn: 'body',
      timeout: CONFLUENCE_IMPORT_TIMEOUT,
    }),
  );
}

export async function syncConfluenceSpaceApi(payload: ConfluenceSyncPayload) {
  return unwrapBody(
    requestClient.post<ApiResponse<ConfluenceSyncResult>>('/knowledge/documents/confluence/sync', payload, {
      responseReturn: 'body',
      timeout: CONFLUENCE_SYNC_TIMEOUT,
    }),
  );
}

export function getOcrStatusApi() {
  return requestClient.get<OcrStatus>('/knowledge/documents/ocr/status');
}

/**
 * 原页预览地址：不传 page 返回原件（PDF / 图片），传 page（1 起）返回该页 JPEG。
 * 二进制接口、不走信封，也不支持 query 传 token —— 必须用 `fetchAuthenticatedBlob`。
 */
export function documentOriginalUrl(payload: { documentId: string; version?: number; page?: number }): string {
  const params = new URLSearchParams({ id: payload.documentId });
  if (payload.version != null) params.set('version', String(payload.version));
  if (payload.page != null) params.set('page', String(payload.page));
  return resolveApiUrl(`/knowledge/documents/original?${params.toString()}`);
}

export function getConfluenceStatusApi() {
  return requestClient.get<ConfluenceStatus>('/knowledge/documents/confluence/status');
}

export async function importYuqueDocApi(payload: YuqueImportPayload) {
  return unwrapBody(
    requestClient.post<ApiResponse<DocumentImportResult>>('/knowledge/documents/yuque/import', payload, {
      responseReturn: 'body',
      timeout: YUQUE_IMPORT_TIMEOUT,
    }),
  );
}

export async function syncYuqueApi(payload: YuqueSyncPayload) {
  return unwrapBody(
    requestClient.post<ApiResponse<YuqueSyncResult>>('/knowledge/documents/yuque/sync', payload, {
      responseReturn: 'body',
      timeout: YUQUE_SYNC_TIMEOUT,
    }),
  );
}

export function getYuqueStatusApi() {
  return requestClient.get<YuqueStatus>('/knowledge/documents/yuque/status');
}

/** 1205 = 语雀不可用（未启用 / 缺配置 / host 不在白名单）：置灰入口，不引导重试 */
export function isYuqueUnavailableError(error: unknown): boolean {
  return error instanceof ApiError && error.code === 1205;
}

/** 1206 = 语雀上游失败（Cookie 过期、限流、超时）：可重试 */
export function isYuqueUpstreamError(error: unknown): boolean {
  return error instanceof ApiError && error.code === 1206;
}

/** 1103 = 同一知识库已有同步任务在跑 */
export function isYuqueConflictError(error: unknown): boolean {
  return error instanceof ApiError && error.code === 1103;
}

/**
 * 后端已拆码：1201 = 功能不可用（未启用 / 未配置 base-url、token、host-allowlist），
 * 1202 = 上游失败（401/403/404、超时、正文为空、列表拉取失败），1103 = 同空间已有同步任务。
 * 不再对 message 做正则匹配——文案改动不会影响分流。
 */
export function isConfluenceUnavailableError(error: unknown): boolean {
  return error instanceof ApiError && error.code === 1201;
}

export function isConfluenceUpstreamError(error: unknown): boolean {
  return error instanceof ApiError && error.code === 1202;
}

export function isConfluenceConflictError(error: unknown): boolean {
  return error instanceof ApiError && error.code === 1103;
}

export function getDocumentDetailApi(id: string) {
  return requestClient.get<DocumentDetail>('/knowledge/documents/detail', { params: { id } });
}

export function updateDocumentApi(payload: DocumentUpdatePayload) {
  return requestClient.post<DocumentItem>('/knowledge/documents/update', payload);
}

export async function deleteDocumentApi(id: string) {
  await requestClient.post('/knowledge/documents/delete', { id });
}

export function reindexDocumentApi(id: string, version?: number) {
  return requestClient.post<{
    documentId: string;
    version: number;
    charCount: number;
    headingCount: number;
    chunkCount: number;
    ingestStatus: KnowledgeIngestStatus;
  }>('/knowledge/documents/reindex', { id, version });
}

export function getDocumentVersionsApi(payload: { documentId: string; page: number; pageSize: number }) {
  return requestClient
    .post<WirePage<DocumentVersion>>('/knowledge/documents/versions', payload)
    .then((page) => withTotal(page));
}

export function getDocumentChunksApi(payload: {
  documentId: string;
  version?: number;
  page: number;
  pageSize: number;
}) {
  return requestClient
    .post<WirePage<DocumentChunk>>('/knowledge/documents/chunks', payload)
    .then((page) => withTotal(page));
}

/**
 * 原文：该版本完整、规范的 Markdown（上传只保留转换结果，原始 PDF / DOCX 不落库）。
 * 后端可能按 text/markdown 直出，也可能包成信封或对象，字段名未定时取最长的那段文本。
 */
function extractMarkdownText(raw: unknown, depth = 0): string {
  if (typeof raw === 'string') return raw;
  if (Array.isArray(raw)) {
    return raw
      .map((item) => extractMarkdownText(item, depth))
      .filter(Boolean)
      .join('\n');
  }
  if (!raw || typeof raw !== 'object' || depth > 3) return '';
  const record = raw as Record<string, unknown>;
  for (const key of ['contentMd', 'markdown', 'content', 'text', 'md', 'data']) {
    const text = extractMarkdownText(record[key], depth + 1);
    if (text) return text;
  }
  let longest = '';
  for (const value of Object.values(record)) {
    const text = typeof value === 'string' ? value : extractMarkdownText(value, depth + 1);
    if (text.length > longest.length) longest = text;
  }
  return longest;
}

export async function getDocumentContentApi(payload: { documentId: string; version?: number }): Promise<string> {
  const body = await requestClient.get<unknown>('/knowledge/documents/content', {
    params: { id: payload.documentId, ...(payload.version != null ? { version: payload.version } : {}) },
    responseReturn: 'body',
  });
  return extractMarkdownText(isApiResponse(body) ? unwrap<unknown>(body) : body);
}

export function searchKnowledgeApi(payload: SearchPayload) {
  return requestClient.post<SearchResult>('/knowledge/search', payload);
}

/** embedding 总览：管理端只展示进度与失败数，后端不会返回 base-url / 密钥 */
export interface EmbeddingStatus {
  /** 总开关 */
  enabled: boolean;
  /** 开关打开且配置了 base-url；false 时混合检索会退回关键词 */
  configured: boolean;
  model: string;
  dimension: number;
  chunkTotal: number;
  embedded: number;
  pending: number;
  failed: number;
  none: number;
}

export interface EmbeddingProbeResult {
  enabled: boolean;
  configured: boolean;
  available: boolean;
  model: string;
  dimension: number;
  latencyMs: number;
  message: string | null;
}

export interface EmbeddingRebuildPayload {
  /** 只处理指定文档/版本；version 不传表示当前版本 */
  documentId?: string | number;
  version?: number;
  moduleId?: string | number;
  /** true 时已 embedded 的也重嵌 */
  force?: boolean;
}

export interface EmbeddingRebuildResult {
  jobId: string;
  scanned: number;
  embedded: number;
  failed: number;
  dimension: number;
  latencyMs: number;
  message: string | null;
}

export function getEmbeddingStatusApi() {
  return requestClient.get<EmbeddingStatus>('/knowledge/embedding/status');
}

/** 会真实调用一次上游、消耗额度：调用方必须自己做防抖与 loading */
export function probeEmbeddingApi() {
  return requestClient.post<EmbeddingProbeResult>('/knowledge/embedding/probe');
}

/** 重建是同步有界接口，可能跑几十秒；超时按文档建议放宽到 120s 以上 */
export function rebuildEmbeddingApi(payload: EmbeddingRebuildPayload = {}) {
  return requestClient.post<EmbeddingRebuildResult>('/knowledge/embedding/rebuild', payload, { timeout: 180_000 });
}

export async function getMetricListApi(query: MetricListQuery) {
  const page = await requestClient.post<WirePage<MetricItem>>('/knowledge/metrics/list', query);
  return withTotal(page);
}

export function createMetricApi(payload: MetricWritePayload) {
  return requestClient.post<MetricItem>('/knowledge/metrics/create', payload);
}

export function updateMetricApi(id: string, payload: MetricWritePayload) {
  return requestClient.post<MetricItem>('/knowledge/metrics/update', { id, ...payload });
}

export function getMetricDetailApi(id: string) {
  return requestClient.get<MetricDetail>('/knowledge/metrics/detail', { params: { id } });
}

export async function deleteMetricApi(id: string) {
  await requestClient.post('/knowledge/metrics/delete', { id });
}

export async function getMetricSuggestionListApi(query: MetricSuggestionListDTO) {
  const page = await requestClient.post<WirePage<MetricSuggestionVO>>('/knowledge/metrics/suggestions/list', query);
  return withTotal(page);
}

/** 创建出来固定是 draft 指标；重复创建同一候选后端幂等返回原结果 */
export function createMetricFromSuggestionApi(payload: MetricSuggestionCreateDTO) {
  return requestClient.post<MetricSuggestionVO>('/knowledge/metrics/suggestions/create', payload);
}

export function ignoreMetricSuggestionApi(id: string) {
  return requestClient.post<MetricSuggestionVO>('/knowledge/metrics/suggestions/ignore', { id });
}

export function rebuildMetricSuggestionsApi(documentId: string, version?: number) {
  return requestClient.post<MetricSuggestionRebuildResult>('/knowledge/metrics/suggestions/rebuild', {
    documentId,
    version,
  });
}

/** 单次最多 50 个；后端逐条创建 draft 指标并自动关联来源文档 */
export function batchCreateMetricsApi(ids: string[]) {
  return requestClient.post<MetricSuggestionBatchCreateResult>('/knowledge/metrics/suggestions/batch-create', { ids });
}

/** 逻辑删除并加入抑制名单：同一文档重新抽取不会再生成同名候选 */
export async function deleteMetricSuggestionApi(id: string) {
  await requestClient.post('/knowledge/metrics/suggestions/delete', { id });
}

/** 单次最多 100 个；已创建指标的候选会被跳过 */
export function batchDeleteMetricSuggestionsApi(ids: string[]) {
  return requestClient.post<MetricSuggestionBatchDeleteResult>('/knowledge/metrics/suggestions/batch-delete', { ids });
}

export async function getLinksApi(query: LinkListQuery) {
  const data = await requestClient.post<{ list: LinkItem[] }>('/knowledge/links/list', query);
  return data?.list ?? [];
}

export async function deleteLinkApi(id: string) {
  await requestClient.post('/knowledge/links/delete', { id });
}

export function bindPageLinkApi(payload: PageLinkBindPayload) {
  return requestClient.post<LinkItem>('/knowledge/links/page', payload);
}

export function bindMetricLinkApi(payload: MetricLinkBindPayload) {
  return requestClient.post<LinkItem>('/knowledge/links/metric', payload);
}

export function bindDataSourceLinkApi(payload: DataSourceLinkBindPayload) {
  return requestClient.post<LinkItem>('/knowledge/links/data-source', payload);
}

export async function getPageIndexListApi(query: PageIndexListQuery) {
  const page = await requestClient.post<WirePage<PageIndexItem>>('/knowledge/page-index/list', query);
  return withTotal(page);
}

export function getPageIndexDetailApi(pageId: string) {
  return requestClient.get<PageIndexItem>('/knowledge/page-index/detail', { params: { pageId } });
}

export function rebuildPageIndexApi(payload: PageIndexRebuildPayload) {
  return requestClient.post<PageIndexRebuildResult>('/knowledge/page-index/rebuild', payload);
}

export async function getKnowledgeComponentListApi(query: ComponentListQuery) {
  const page = await requestClient.post<WirePage<ComponentCapabilityItem>>('/knowledge/components/list', query);
  return withTotal(page);
}

export function getKnowledgeComponentDetailApi(type: string) {
  return requestClient.get<ComponentCapabilityDetail>('/knowledge/components/detail', { params: { type } });
}

export function syncComponentsApi() {
  return requestClient.post<ComponentSyncResult>('/knowledge/components/sync');
}

export async function getJobListApi(query: JobListQuery) {
  const page = await requestClient.post<WirePage<JobItem>>('/knowledge/jobs/list', query);
  return withTotal(page);
}

export function getJobDetailApi(id: string) {
  return requestClient.get<JobItem>('/knowledge/jobs/detail', { params: { id } });
}

/** 数据源契约是后端不透明 JSON，读取时按前端 ApiContract 使用即可。 */
export type { ApiContract };

export type DocumentAclPermission = 'view' | 'edit';
export type DocumentAclSubjectType = 'user' | 'role';

export interface DocumentAclEntry {
  id: string;
  documentId: string;
  subjectType: DocumentAclSubjectType;
  subjectId: string;
  permission: DocumentAclPermission;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentAclGrantPayload {
  documentId: string;
  subjectType: DocumentAclSubjectType;
  subjectId: string;
  permission: DocumentAclPermission;
}

/** `edit` 同时具备查看；没有 ACL 时按密级判定（confidential 只对 owner / admin 开放） */
export async function getDocumentAclListApi(documentId: string): Promise<DocumentAclEntry[]> {
  const list = await requestClient.post<unknown[] | null>('/knowledge/documents/acl/list', { documentId });
  if (!Array.isArray(list)) return [];
  const entries: DocumentAclEntry[] = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const raw = item as Record<string, unknown>;
    if (raw.id == null) continue;
    const permission: DocumentAclPermission = raw.permission === 'edit' ? 'edit' : 'view';
    entries.push({
      id: String(raw.id),
      documentId: String(raw.documentId ?? documentId),
      subjectType: raw.subjectType === 'role' ? 'role' : 'user',
      subjectId: String(raw.subjectId ?? ''),
      permission,
      createdBy: String(raw.createdBy ?? ''),
      createdAt: String(raw.createdAt ?? ''),
      updatedAt: String(raw.updatedAt ?? ''),
    });
  }
  return entries;
}

export async function grantDocumentAclApi(payload: DocumentAclGrantPayload): Promise<void> {
  await requestClient.post('/knowledge/documents/acl/grant', {
    documentId: payload.documentId,
    subjectType: payload.subjectType,
    subjectId: payload.subjectId,
    permission: payload.permission,
  });
}

export async function revokeDocumentAclApi(id: string): Promise<void> {
  await requestClient.post('/knowledge/documents/acl/revoke', { id });
}
