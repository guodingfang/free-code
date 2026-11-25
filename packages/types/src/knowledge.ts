/**
 * 知识库 / 评测相关的后端契约类型（只读视图对象）。
 * 雪花 id 与 `moduleId` 在 spec 里可能写成 number，前端在 api 边界统一归一成 string。
 */

export interface TaskVO {
  id: string;
  taskType: string;
  bizId: string;
  moduleId: string;
  payload: Record<string, unknown>;
  status: string;
  priority: number;
  attempts: number;
  maxAttempts: number;
  progress: number;
  stage: string;
  cancelRequested: boolean;
  nextRunAt: string;
  /** 入队命中幂等（同 taskType + bizId + payload 已有任务）时为 true；新建时后端下发 null */
  deduplicated: boolean;
  lastError: string;
  createdBy: string;
  operator: string;
  createdAt: string;
  updatedAt: string;
  finishedAt: string;
}

export interface TaskStatsVO {
  total: number;
  queued: number;
  running: number;
  succeeded: number;
  failed: number;
  cancelled: number;
  oldestQueuedAt: string;
  oldestQueuedWaitSeconds: number;
  succeeded24h: number;
  failed24h: number;
  /** 0–100，不是 0–1 */
  failureRate24h: number;
}

/** 组件能力列表项：不含契约明细，详情接口才返回 propsSchema 等 */
export interface ComponentCapabilityVO {
  id: string;
  type: string;
  name: string | null;
  groupName: string | null;
  source: string | null;
  semanticDesc: string | null;
  useWhen: string | null;
  childTypes: string[];
  schemaVersion: string | null;
  schemaSource: 'derived' | 'registry' | 'manual' | null;
  /** 死字段：derived 恒为 0.3、其余人工给，展示语义一律看 schemaSource */
  confidence: number | null;
  syncedAt: string | null;
}

/** 生成质量看板的评测产物目录状态：hint 非空时代替数据展示原因 */
export interface DriftStatus {
  root: string;
  exists: boolean;
  readable: boolean;
  /** 数据来源：mongo（已发布入库）/ files（只读磁盘）/ mongo+files / none */
  source: string;
  runCount: number;
  mongoRunCount: number;
  diskRunCount: number;
  ignoredCount: number;
  latestRunId: string | null;
  latestGeneratedAt: string | null;
  hint: string | null;
}
