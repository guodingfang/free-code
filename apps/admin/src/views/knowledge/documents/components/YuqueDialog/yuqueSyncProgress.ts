/**
 * 只声明本模块用到的字段子集：纯计算模块不能 import `@/api`——
 * 测试侧 `@/*` 指向 editor，会解析失败并把整条 editor 依赖带进类型检查。
 */
export interface YuqueSyncBatch {
  namespace: string;
  bookId: number;
  tocRootUuid: string | null;
  scanned: number;
  total: number;
  created: number;
  updated: number;
  unchanged: number;
  skipped: number;
  failed: number;
  archived: number;
  truncated: boolean;
  nextStart: number | null;
  skips: string[];
  errors: string[];
  detailsTruncated: boolean;
  jobId: string;
  costMs: number;
}

/**
 * 语雀同步可能分多批（`truncated=true` 时服务端还有未处理文档），
 * 这里把每批结果累加成一份「总账」，供结果卡片按 §5 的四种情况渲染。
 */
export interface YuqueSyncTotals {
  namespace: string;
  bookId: number | null;
  tocRootUuid: string | null;
  /** 跨批次累计的处理数；= 已入库 + 跳过 + 失败 之外还含「未变」 */
  scanned: number;
  /** 子树内文档总数（各批相同，取最新一次） */
  total: number;
  created: number;
  updated: number;
  unchanged: number;
  skipped: number;
  failed: number;
  archived: number;
  /** 最后一批是否仍被截断：正常跑完循环后应为 false */
  truncated: boolean;
  nextStart: number | null;
  skips: string[];
  errors: string[];
  detailsTruncated: boolean;
  /** 最后一次汇总任务 ID */
  jobId: string;
  /** 累计耗时 */
  costMs: number;
  batches: number;
}

export const EMPTY_YUQUE_TOTALS: YuqueSyncTotals = {
  namespace: '',
  bookId: null,
  tocRootUuid: null,
  scanned: 0,
  total: 0,
  created: 0,
  updated: 0,
  unchanged: 0,
  skipped: 0,
  failed: 0,
  archived: 0,
  truncated: false,
  nextStart: null,
  skips: [],
  errors: [],
  detailsTruncated: false,
  jobId: '',
  costMs: 0,
  batches: 0,
};

/** 明细最多保留这么多条：服务端每批上限 50，多批累加后没必要无限增长 */
const MAX_DETAIL_LINES = 100;

const takeDetails = (previous: string[], incoming: string[] | undefined): string[] => {
  if (!incoming?.length) return previous;
  return [...previous, ...incoming].slice(0, MAX_DETAIL_LINES);
};

/**
 * 累加一批同步结果。
 * `scanned` 是**本批**处理数（受 limit 约束），必须自己跨批相加，否则进度会永远停在一批的量上。
 */
export function mergeYuqueBatch(previous: YuqueSyncTotals, batch: YuqueSyncBatch): YuqueSyncTotals {
  const skips = takeDetails(previous.skips, batch.skips);
  const errors = takeDetails(previous.errors, batch.errors);
  return {
    namespace: batch.namespace || previous.namespace,
    bookId: batch.bookId ?? previous.bookId,
    tocRootUuid: batch.tocRootUuid ?? previous.tocRootUuid,
    scanned: previous.scanned + batch.scanned,
    total: batch.total,
    created: previous.created + batch.created,
    updated: previous.updated + batch.updated,
    unchanged: previous.unchanged + batch.unchanged,
    skipped: previous.skipped + batch.skipped,
    failed: previous.failed + batch.failed,
    archived: previous.archived + batch.archived,
    truncated: batch.truncated,
    nextStart: batch.nextStart,
    skips,
    errors,
    detailsTruncated: previous.detailsTruncated || batch.detailsTruncated,
    jobId: batch.jobId || previous.jobId,
    costMs: previous.costMs + batch.costMs,
    batches: previous.batches + 1,
  };
}

export type YuqueSyncOutcome = 'done' | 'skipped' | 'partial' | 'incomplete';

/**
 * §5 的四种结果：`code=0` 只代表接口调用成功，跳过与失败都靠字段表达。
 * `incomplete` 优先于其它分支——被截断时用户最需要知道「还没跑完」。
 */
export function yuqueSyncOutcome(totals: YuqueSyncTotals): YuqueSyncOutcome {
  if (totals.truncated) return 'incomplete';
  if (totals.failed > 0) return 'partial';
  if (totals.skipped > 0) return 'skipped';
  return 'done';
}

/**
 * 下一批的 start：服务端以目录游标为准，只能用它给的 `nextStart`。
 * 返回 null 表示该停（已不截断，或服务端没给游标——没有游标还继续会死循环）。
 */
export function nextYuqueStart(batch: YuqueSyncBatch): number | null {
  if (!batch.truncated) return null;
  if (batch.nextStart == null) return null;
  return batch.nextStart;
}
