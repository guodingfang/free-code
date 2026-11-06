import type { ApiContract } from '@free-code/types';
import { requestClient } from '@/api/request';
import type { WirePage } from '../normalize';
import { withTotal } from '../normalize';

/** 知识域枚举见 docs/需求文档与AI动态搭建-后端契约补充清单.md §11.3（后端最终值）。 */
export type KnowledgeDocType = 'requirement' | 'design' | 'metric' | 'other';
export type KnowledgeStatus = 'draft' | 'active' | 'archived';
export type KnowledgeSensitivity = 'public' | 'internal' | 'confidential';
export type KnowledgeIngestStatus = 'pending' | 'chunked' | 'failed';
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
  sourceType: string;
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
}

export interface DocumentListQuery {
  page: number;
  pageSize: number;
  moduleId?: string;
  docType?: KnowledgeDocType;
  status?: KnowledgeStatus;
  sensitivity?: KnowledgeSensitivity;
  keyword?: string;
  tag?: string;
  ownerId?: string;
}

export interface DocumentImportPayload {
  title: string;
  moduleId?: string | null;
  docType?: KnowledgeDocType;
  tags?: string[];
  sensitivity?: KnowledgeSensitivity;
  contentMd: string;
  documentId?: string;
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
  publishedVersion: number | null;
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
  publishedVersion?: number;
  lastIndexedAt?: string;
}

export type ComponentSource = 'system' | 'business' | 'composite' | string;

/** 列表刻意不返回契约明细（体积），详情再拉 */
export interface ComponentCapabilityItem {
  id: string;
  type: string;
  name: string | null;
  groupName: string | null;
  source: ComponentSource | null;
  semanticDesc: string | null;
  useWhen: string | null;
  childTypes: string[];
  schemaVersion: string | null;
  schemaSource: 'derived' | 'registry' | 'manual' | null;
  confidence: number | null;
  syncedAt: string | null;
}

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

export function importDocumentApi(payload: DocumentImportPayload) {
  return requestClient.post<DocumentImportResult>('/knowledge/documents/import', payload);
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
