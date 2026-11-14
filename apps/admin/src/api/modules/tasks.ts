import { requestClient } from '@/api/request';
import type { WirePage } from '../normalize';
import { toNumber, toStringId, withTotal } from '../normalize';

/** 任务队列（P2-3）：文档导入 / 重建、向量重建、页面索引重建共用一套队列 */
export type KnowledgeTaskType = 'document_import' | 'document_reindex' | 'embedding_rebuild' | 'page_index_rebuild';
export type KnowledgeTaskStatus = 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled';
export type KnowledgeTaskStage = 'importing' | 'reindexing' | 'embedding' | 'indexing' | 'finalizing' | 'done';

export interface KnowledgeTaskItem {
  id: string;
  taskType: KnowledgeTaskType | string;
  bizId: string;
  moduleId: string;
  payload: Record<string, unknown>;
  status: KnowledgeTaskStatus | string;
  priority: number;
  attempts: number;
  maxAttempts: number;
  progress: number;
  stage: KnowledgeTaskStage | string;
  /** running 时置 true 表示已收到取消请求，协作取消生效前不要重复提交 */
  cancelRequested: boolean;
  lastError: string;
  createdBy: string;
  operator: string;
  createdAt: string;
  updatedAt: string;
  finishedAt: string;
}

export interface KnowledgeTaskStats {
  total: number;
  queued: number;
  running: number;
  succeeded: number;
  failed: number;
  cancelled: number;
}

export interface KnowledgeTaskListQuery {
  page: number;
  pageSize: number;
  taskType?: string;
  status?: string;
  bizId?: string;
}

const asRecord = (raw: unknown): Record<string, unknown> =>
  raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};

/** 任务字段在 spec 里是 string / number 混着写的，列表 / 详情统一按前端形状收敛 */
function normalizeTask(raw: unknown): KnowledgeTaskItem {
  const item = asRecord(raw);
  return {
    id: toStringId(item.id),
    taskType: toStringId(item.taskType),
    bizId: toStringId(item.bizId),
    moduleId: toStringId(item.moduleId),
    payload: asRecord(item.payload),
    status: toStringId(item.status),
    priority: toNumber(item.priority),
    attempts: toNumber(item.attempts),
    maxAttempts: toNumber(item.maxAttempts, 1),
    progress: Math.min(100, Math.max(0, toNumber(item.progress))),
    stage: toStringId(item.stage),
    cancelRequested: Boolean(item.cancelRequested),
    lastError: item.lastError == null ? '' : String(item.lastError),
    createdBy: toStringId(item.createdBy),
    operator: toStringId(item.operator),
    createdAt: toStringId(item.createdAt),
    updatedAt: toStringId(item.updatedAt),
    finishedAt: toStringId(item.finishedAt),
  };
}

export async function getTaskStatsApi(): Promise<KnowledgeTaskStats> {
  const raw = asRecord(await requestClient.get<unknown>('/knowledge/tasks/stats'));
  return {
    total: toNumber(raw.total),
    queued: toNumber(raw.queued),
    running: toNumber(raw.running),
    succeeded: toNumber(raw.succeeded),
    failed: toNumber(raw.failed),
    cancelled: toNumber(raw.cancelled),
  };
}

export async function getTaskListApi(query: KnowledgeTaskListQuery) {
  const page = await requestClient.post<WirePage<unknown>>('/knowledge/tasks/list', query);
  const { list, total } = withTotal(page);
  return { list: list.map(normalizeTask), total };
}

export async function getTaskDetailApi(id: string): Promise<KnowledgeTaskItem> {
  return normalizeTask(await requestClient.get<unknown>('/knowledge/tasks/detail', { params: { id } }));
}

/** 只有 failed / cancelled 可重试，其余状态后端返回 1103 */
export function retryTaskApi(id: string) {
  return requestClient.post<unknown>('/knowledge/tasks/retry', { id });
}

/** queued 直接取消；running 置 cancelRequested；已结束返回 1103 */
export function cancelTaskApi(id: string) {
  return requestClient.post<unknown>('/knowledge/tasks/cancel', { id });
}

/** 清理 N 天前的已结束任务，仅管理员开放 */
export async function cleanupTasksApi(days = 7): Promise<number> {
  const raw = asRecord(await requestClient.post<unknown>('/knowledge/tasks/cleanup', null, { params: { days } }));
  return toNumber(raw.removed);
}
