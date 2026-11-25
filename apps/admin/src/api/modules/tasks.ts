import type { TaskStatsVO, TaskVO } from '@free-code/types';
import { requestClient } from '@/api/request';
import type { WirePage } from '../normalize';
import { toNumber, toStringId, withTotal } from '../normalize';

/** 任务队列（P2-3）：文档导入 / 重建、向量重建、页面索引重建共用一套队列 */
export type KnowledgeTaskType =
  'document_import' | 'document_reindex' | 'document_ocr' | 'embedding_rebuild' | 'page_index_rebuild';
export type KnowledgeTaskStatus = 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled';
export type KnowledgeTaskStage =
  'importing' | 'reindexing' | 'embedding' | 'indexing' | 'finalizing' | 'done' | 'cancelled';

export type KnowledgeTaskItem = TaskVO;
export type KnowledgeTaskStats = TaskStatsVO;

export interface EnqueueTaskPayload {
  taskType: KnowledgeTaskType;
  bizId?: string;
  moduleId?: string | number;
  payload?: Record<string, unknown>;
  priority?: number;
  maxAttempts?: number;
  /** 不传时同 taskType + bizId + payload 重复提交不会新建，直接返回已存在那条 */
  idempotencyKey?: string;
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
    nextRunAt: toStringId(item.nextRunAt),
    deduplicated: Boolean(item.deduplicated),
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
    oldestQueuedAt: toStringId(raw.oldestQueuedAt),
    oldestQueuedWaitSeconds: Math.max(0, toNumber(raw.oldestQueuedWaitSeconds)),
    succeeded24h: toNumber(raw.succeeded24h),
    failed24h: toNumber(raw.failed24h),
    failureRate24h: Math.min(100, Math.max(0, toNumber(raw.failureRate24h))),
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

/**
 * 业务页提交任务：同 taskType + bizId + payload 重复提交不会新建、直接回已存在那条；
 * `deduplicated === true` 才是「本次没新建」的判断依据（status 仍是 queued，看不出来）。
 */
export async function enqueueTaskApi(input: EnqueueTaskPayload): Promise<KnowledgeTaskItem> {
  return normalizeTask(await requestClient.post<unknown>('/knowledge/tasks/enqueue', input));
}

/** queued 直接取消；running 置 cancelRequested；已结束返回 1103 */
export function cancelTaskApi(id: string) {
  return requestClient.post<unknown>('/knowledge/tasks/cancel', { id });
}

/** 清理 N 天前的已结束任务，仅管理员开放；后端 `R<Integer>` 且 responseReturn 已是 data，拿到就是删除条数 */
export async function cleanupTasksApi(days = 7): Promise<number> {
  return toNumber(await requestClient.post<unknown>('/knowledge/tasks/cleanup', null, { params: { days } }));
}
