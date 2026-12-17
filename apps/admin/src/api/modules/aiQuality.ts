import { requestClient } from '@/api/request';
import { ITEM_STATUSES, type ItemStatus } from './aiItems';

/**
 * 「生成质量」页（总览 / 质量 / 评测 / 自成长）的数据层。
 *
 * 三条与直觉不符的契约（都实测确认过）：
 * 1. 部分计数是**字符串**（后端把 Long 序列化成字符串），归一化在这里统一转成 number；
 * 2. `growth/trend` 返回 `{ windowDays, sampleCount, points[], fingerprintChanged }`，
 *    不是裸数组，点内字段是 `fingerprintHash`；
 * 3. 点集**只含有样本的日期**：缺失的那天不是 0，画图必须断开而不是补零。
 */

/** 计数字段兼容 number / string；解析不出数值时给 0 */
function toNumber(value: unknown): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

/** 比率 / 均值这类可缺省字段：缺失返回 null（不要补成 0，会把「没数据」显示成「0%」） */
function toNumberOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function toText(value: unknown): string {
  return typeof value === 'string' ? value : value == null ? '' : String(value);
}

/**
 * 指标 JSON 字符串 → 对象。
 * 解析失败不抛错：返回 null 并保留原文，展示层据此降级成「指标数据不可解析」，
 * 而不是把 `{"errorCount":0}` 当文本渲染。
 */
export function parseMetricJson(raw: unknown): { parsed: Record<string, number> | null; raw: string } {
  if (raw && typeof raw === 'object') {
    return { parsed: raw as Record<string, number>, raw: JSON.stringify(raw) };
  }
  const text = toText(raw).trim();
  if (!text) return { parsed: null, raw: '' };
  try {
    const value = JSON.parse(text) as unknown;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return { parsed: value as Record<string, number>, raw: text };
    }
    return { parsed: null, raw: text };
  } catch {
    return { parsed: null, raw: text };
  }
}

/* ───────────────────────── A · 成长趋势 ───────────────────────── */

/** 失败构成：**五个键恒定存在**（后端已修，缺键会让构成图塌陷） */
export interface GrowthOutcomes {
  success: number;
  timeout: number;
  empty: number;
  error: number;
  cancelled: number;
}

/**
 * 采用率：`reported === 0` 表示「还没接埋点」，不是「没人用」。
 *
 * ⚠️ 2026-11-27 后端改了口径：`adoptedRate` / `asIsRate` 的分母从**总生成数**改成
 * **已上报数**（`reported`）。所以「采用率 100%」可能只代表 7 次上报里有 7 次采纳，
 * 而同期可能发生过 295 次生成 —— 必须配合 `reportingCoverage` 一起看。
 */
export interface GrowthAdoption {
  reported: number;
  asIsCount: number;
  editedCount: number;
  discardedCount: number;
  /** 已上报样本里的采纳比例（分母是 `reported`，不是总生成数） */
  adoptedRate: number | null;
  asIsRate: number | null;
  /**
   * 上报覆盖率 = `reported / successCount`（分母是**成功生成数**，失败/取消的没有产物可应用）。
   * 实测：sample=8 / success=7 / reported=6 → 0.8571（6/7，不是 6/8）。
   */
  reportingCoverage: number | null;
}

/** 问题归因六桶：`counts` 恒存在；`evidence` 只含出现过的桶 */
export interface GrowthAttribution {
  /**
   * 有问题的样本数。
   * ⚠️ 它等于 `(1 - structureRate) × successCount`，**不是 `failureCount`** ——
   * 生成可以「成功完成但结构不合规」，两个分母不同。
   */
  attributed: number;
  counts: Record<string, number>;
  evidence: Record<string, Array<{ item: string; count: number }>>;
}

/** 知识传导链：任一组样本 < 3 时 uplift 为 null */
export interface GrowthKnowledge {
  retrievalCoverage: number | null;
  citationUplift: number | null;
  exemplarHitRate: number | null;
  exemplarUplift: number | null;
  citationGroupSize: number;
  noCitationGroupSize: number;
  exemplarGroupSize: number;
  noExemplarGroupSize: number;
  /** 参考页（相似历史页面）命中率与提升；老接口没有这一段时为 null */
  referencePageHitRate: number | null;
  referencePageUplift: number | null;
  referencePageGroupSize: number;
  noReferencePageGroupSize: number;
}

/**
 * 人工改动幅度（`ai_gen_samples.diff.magnitude` 的中位数）。
 *
 * 只统计「有 AI 初稿 + 配对可信 + 非评测流量」的样本：手工登记的页面没有初稿，
 * `magnitude` 恒 0，算进来会把中位数压成 0（显示成「人几乎没改」）。
 */
export interface AiEditMagnitude {
  /** 参与统计的样本数；0 时 `median` / `p90` 为 null */
  samples: number;
  /** 被排除的样本数 */
  skipped: number;
  median: number | null;
  p90: number | null;
  /** samples=0 时给原因，直接展示 */
  note: string | null;
}

/**
 * 高频校验问题的一行。
 *
 * 两种口径（页面展示用 `topIssuePaths`，挖掘用稳定签名）：
 * - `topIssuePaths` 的 `item` 里带元素 id（`/elementsMap/el_chart_qty/...`），每次生成都变，
 *   同一类问题会裂成很多行、每行 count 都是 1；
 * - `topIssueSignatures` 的 `item` 是 `错误码|组件|属性路径`，稳定、可跨生成聚簇。
 */
export interface IssuePathRow {
  item: string;
  count: number;
  /** 已有规则覆盖（跨元素 id 按「错误码 + 属性路径」匹配） */
  covered: boolean;
  /** 覆盖它那条规则的状态；没覆盖时为 null */
  itemStatus: ItemStatus | null;
  /** 仅签名版有：规则项的主键，覆盖判断零猜测 */
  dedupKey: string;
}

export interface GrowthSummary {
  windowDays: number;
  /** 尝试数（含失败）。`0` 时整页空态 */
  sampleCount: number;
  successCount: number;
  failureCount: number;
  /** 成功完成 / 尝试；尝试为 0 时为 null */
  successRate: number | null;
  /** 窗口起点；无数据为 null */
  since: string | null;
  /** 零校验错误比例 0~1；分母是**成功样本**（只算 errorCount，不算 warning） */
  errorFreeRate: number | null;
  /** `errorFreeRate` 的语义化别名（后端同值返回两个名字），新代码优先用它 */
  structureRate: number | null;
  /** 警示率：成功样本中 `warningCount > 0` 的占比。PROP_TYPE / UNKNOWN_PROP 都是 warning */
  warningRate: number | null;
  /** 一次成型率：无修复、无 parse 重试 */
  firstPassRate: number | null;
  avgWarnings: number | null;
  /** 出现 PROP_TYPE（属性类型写错）的比例，当前最大劣化来源 */
  propTypeRate: number | null;
  avgRepairRounds: number | null;
  /** 生成条件指纹（8 位十六进制） */
  fingerprint: string | null;
  fingerprintChanged: boolean | null;
  outcomes: GrowthOutcomes;
  adoption: GrowthAdoption;
  attribution: GrowthAttribution;
  knowledge: GrowthKnowledge;
  topIssuePaths: IssuePathRow[];
  /**
   * 稳定签名版的高频问题（同一类问题聚成一行，`count` 才是真实频次）。
   * 只统计 12-01 之后带 `issueSignatures` 的埋点，所以可能比 `topIssuePaths` 少；
   * 展示层优先用它，为空时回退到路径版。
   */
  topIssueSignatures: IssuePathRow[];
  /** 人工改动幅度；老接口没有这一段时为 null */
  aiEditMagnitude: AiEditMagnitude | null;
}

export interface GrowthTrendPoint {
  date: string;
  /** 尝试数（含失败） */
  sampleCount: number;
  successCount: number;
  /** 恒为数值：points 只包含有样本的日期 */
  successRate: number | null;
  /** 以下四个比率在当日 successCount=0 时为 null → **画图必须断线，不要画成 0** */
  errorFreeRate: number | null;
  structureRate: number | null;
  /** 警示率：`warningCount > 0` 的样本占比；与零校验错误率是**两个不同的问题** */
  warningRate: number | null;
  firstPassRate: number | null;
  avgWarnings: number | null;
  propTypeRate: number | null;
  /** 每天的生成条件指纹：与前一天不同就要断开折线 */
  fingerprintHash: string;
}

export interface GrowthTrend {
  windowDays: number;
  sampleCount: number;
  points: GrowthTrendPoint[];
  fingerprintChanged: boolean | null;
}

const OUTCOME_KEYS = ['success', 'timeout', 'empty', 'error', 'cancelled'] as const;

/** 五键恒定：后端缺键时补 0，避免构成图塌陷 */
function toOutcomes(raw: unknown): GrowthOutcomes {
  const source = (raw ?? {}) as Record<string, unknown>;
  const result = {} as GrowthOutcomes;
  OUTCOME_KEYS.forEach((key) => {
    result[key] = toNumber(source[key]);
  });
  return result;
}

function toAdoption(raw: unknown): GrowthAdoption {
  const source = (raw ?? {}) as Record<string, unknown>;
  return {
    reported: toNumber(source.reported),
    asIsCount: toNumber(source.asIsCount),
    editedCount: toNumber(source.editedCount),
    discardedCount: toNumber(source.discardedCount),
    adoptedRate: toNumberOrNull(source.adoptedRate),
    asIsRate: toNumberOrNull(source.asIsRate),
    reportingCoverage: toNumberOrNull(source.reportingCoverage),
  };
}

function toCountMap(raw: unknown): Record<string, number> {
  const source = (raw ?? {}) as Record<string, unknown>;
  const result: Record<string, number> = {};
  Object.entries(source).forEach(([key, value]) => {
    result[key] = toNumber(value);
  });
  return result;
}

function toAttribution(raw: unknown): GrowthAttribution {
  const source = (raw ?? {}) as Record<string, unknown>;
  const evidenceSource = (source.evidence ?? {}) as Record<string, unknown>;
  const evidence: GrowthAttribution['evidence'] = {};
  Object.entries(evidenceSource).forEach(([bucket, list]) => {
    // evidence 只含出现过的桶；缺键时调用方按 [] 处理
    evidence[bucket] = Array.isArray(list)
      ? list.map((item) => {
          const entry = (item ?? {}) as Record<string, unknown>;
          return { item: toText(entry.item), count: toNumber(entry.count) };
        })
      : [];
  });
  return { attributed: toNumber(source.attributed), counts: toCountMap(source.counts), evidence };
}

function toKnowledge(raw: unknown): GrowthKnowledge {
  const source = (raw ?? {}) as Record<string, unknown>;
  return {
    retrievalCoverage: toNumberOrNull(source.retrievalCoverage),
    citationUplift: toNumberOrNull(source.citationUplift),
    exemplarHitRate: toNumberOrNull(source.exemplarHitRate),
    exemplarUplift: toNumberOrNull(source.exemplarUplift),
    citationGroupSize: toNumber(source.citationGroupSize),
    noCitationGroupSize: toNumber(source.noCitationGroupSize),
    exemplarGroupSize: toNumber(source.exemplarGroupSize),
    noExemplarGroupSize: toNumber(source.noExemplarGroupSize),
    referencePageHitRate: toNumberOrNull(source.referencePageHitRate),
    referencePageUplift: toNumberOrNull(source.referencePageUplift),
    referencePageGroupSize: toNumber(source.referencePageGroupSize),
    noReferencePageGroupSize: toNumber(source.noReferencePageGroupSize),
  };
}

function toItemStatus(value: unknown): ItemStatus | null {
  const text = toText(value);
  return (ITEM_STATUSES as string[]).includes(text) ? (text as ItemStatus) : null;
}

function toIssuePaths(raw: unknown): IssuePathRow[] {
  return Array.isArray(raw)
    ? raw.map((item) => {
        const entry = (item ?? {}) as Record<string, unknown>;
        return {
          item: toText(entry.item),
          count: toNumber(entry.count),
          // 老响应没有这两个字段：缺省按「未覆盖」处理，按钮保持可点
          covered: entry.covered === true,
          itemStatus: toItemStatus(entry.itemStatus),
          dedupKey: toText(entry.dedupKey),
        };
      })
    : [];
}

/**
 * 成长趋势概览。
 *
 * `scene` 默认 `page_`（带下划线才是前缀匹配）：10 个结构化场景不做业务校验，
 * 混进来会把零错率抬向 100%，页面默认只看页面类场景。
 */
/** summary 归一化：`growth/summary` 与 `overview.growth` 是同一份结构，共用这一个入口 */
export function toGrowthSummaryFrom(input: unknown): GrowthSummary {
  const raw = (input ?? {}) as Record<string, unknown>;
  return {
    windowDays: toNumber(raw.windowDays),
    sampleCount: toNumber(raw.sampleCount),
    successCount: toNumber(raw.successCount),
    failureCount: toNumber(raw.failureCount),
    successRate: toNumberOrNull(raw.successRate),
    since: toText(raw.since) || null,
    errorFreeRate: toNumberOrNull(raw.errorFreeRate),
    // 与 errorFreeRate 同值；后端一处缺失时互相兜底
    structureRate: toNumberOrNull(raw.structureRate) ?? toNumberOrNull(raw.errorFreeRate),
    warningRate: toNumberOrNull(raw.warningRate),
    firstPassRate: toNumberOrNull(raw.firstPassRate),
    avgWarnings: toNumberOrNull(raw.avgWarnings),
    propTypeRate: toNumberOrNull(raw.propTypeRate),
    avgRepairRounds: toNumberOrNull(raw.avgRepairRounds),
    fingerprint: toText(raw.fingerprint) || null,
    fingerprintChanged: typeof raw.fingerprintChanged === 'boolean' ? raw.fingerprintChanged : null,
    outcomes: toOutcomes(raw.outcomes),
    adoption: toAdoption(raw.adoption),
    attribution: toAttribution(raw.attribution),
    knowledge: toKnowledge(raw.knowledge),
    topIssuePaths: toIssuePaths(raw.topIssuePaths),
    topIssueSignatures: toIssuePaths(raw.topIssueSignatures),
    aiEditMagnitude: toAiEditMagnitude(raw.aiEditMagnitude),
  };
}

function toAiEditMagnitude(raw: unknown): AiEditMagnitude | null {
  if (!raw || typeof raw !== 'object') return null;
  const source = raw as Record<string, unknown>;
  return {
    samples: toNumber(source.samples),
    skipped: toNumber(source.skipped),
    // 没有样本时后端给 null：不能补成 0，那会被读成「人几乎没改」
    median: toNumberOrNull(source.median),
    p90: toNumberOrNull(source.p90),
    note: toText(source.note) || null,
  };
}

export async function getGrowthSummaryApi(
  days = 30,
  options: { scene?: string; includeEval?: boolean } = {},
): Promise<GrowthSummary> {
  const data = await requestClient.get<Record<string, unknown> | null>('/ai/eval/growth/summary', {
    params: {
      days,
      scene: options.scene ?? 'page_',
      includeEval: options.includeEval === true,
    },
  });
  return toGrowthSummaryFrom(data);
}

/** 趋势点归一化：overview.trend 与 growth/trend 共用 */
export function toTrendPoint(input: unknown): GrowthTrendPoint {
  const point = (input ?? {}) as Record<string, unknown>;
  return {
    date: toText(point.date),
    sampleCount: toNumber(point.sampleCount),
    successCount: toNumber(point.successCount),
    successRate: toNumberOrNull(point.successRate),
    errorFreeRate: toNumberOrNull(point.errorFreeRate),
    structureRate: toNumberOrNull(point.structureRate) ?? toNumberOrNull(point.errorFreeRate),
    warningRate: toNumberOrNull(point.warningRate),
    firstPassRate: toNumberOrNull(point.firstPassRate),
    avgWarnings: toNumberOrNull(point.avgWarnings),
    propTypeRate: toNumberOrNull(point.propTypeRate),
    fingerprintHash: toText(point.fingerprintHash),
  };
}

export async function getGrowthTrendApi(
  days = 30,
  options: { scene?: string; includeEval?: boolean } = {},
): Promise<GrowthTrend> {
  const data = await requestClient.get<Record<string, unknown> | null>('/ai/eval/growth/trend', {
    params: {
      days,
      scene: options.scene ?? 'page_',
      includeEval: options.includeEval === true,
    },
  });
  const raw = data ?? {};
  const points = Array.isArray(raw.points) ? raw.points : [];
  return {
    windowDays: toNumber(raw.windowDays),
    sampleCount: toNumber(raw.sampleCount),
    fingerprintChanged: typeof raw.fingerprintChanged === 'boolean' ? raw.fingerprintChanged : null,
    points: points.map((item) => toTrendPoint(item)),
  };
}

/* ───────────────────────── B · 范例池 ───────────────────────── */

export interface ExemplarStats {
  /** 池子大小 */
  exemplarCount: number;
  /** 清洗注入段后的去重需求数；与 exemplarCount 的差距是重复率 */
  distinctPrompts: number;
  /** 样例来源分布 */
  bySource: { user: number; eval: number; unknown: number };
  moduleCount: number;
  /** 累计被检索命中次数（后端返回字符串）；长期 0 说明池子没被用上 */
  hitTotal: number;
}

export interface ExemplarItem {
  id: string;
  prompt: string;
  moduleId: string | null;
  elementTypes: string[];
  componentCount: number;
  quality: number;
  hitCount: number;
  enabled: boolean;
  lastHitAt: string | null;
}

export function toExemplarStats(raw: Record<string, unknown> | null): ExemplarStats {
  const source = raw ?? {};
  const bySource = (source.bySource ?? {}) as Record<string, unknown>;
  return {
    exemplarCount: toNumber(source.exemplarCount),
    distinctPrompts: toNumber(source.distinctPrompts),
    bySource: {
      user: toNumber(bySource.user),
      eval: toNumber(bySource.eval),
      unknown: toNumber(bySource.unknown),
    },
    moduleCount: toNumber(source.moduleCount),
    hitTotal: toNumber(source.hitTotal),
  };
}

export async function getExemplarStatsApi(): Promise<ExemplarStats> {
  const raw = await requestClient.get<Record<string, unknown> | null>('/knowledge/exemplars/stats');
  return toExemplarStats(raw);
}

/**
 * 「这条需求会给模型看哪些范例」的排查工具，**不是模糊搜索**：
 * 判定要求与需求至少共享 2 个中文 2-gram，无相关范例时返回空数组（不报错）。
 */
export async function searchExemplarsApi(payload: {
  prompt: string;
  moduleId?: string;
  limit?: number;
}): Promise<ExemplarItem[]> {
  const list =
    (await requestClient.get<Record<string, unknown>[] | null>('/knowledge/exemplars/search', {
      params: {
        prompt: payload.prompt,
        ...(payload.moduleId ? { moduleId: payload.moduleId } : {}),
        limit: payload.limit ?? 3,
      },
    })) ?? [];
  return list.map((item) => ({
    id: toText(item.id),
    prompt: toText(item.prompt),
    moduleId: toText(item.moduleId) || null,
    elementTypes: Array.isArray(item.elementTypes) ? item.elementTypes.map((type) => toText(type)) : [],
    componentCount: toNumber(item.componentCount),
    quality: toNumberOrNull(item.quality) ?? 0,
    hitCount: toNumber(item.hitCount),
    enabled: item.enabled !== false,
    lastHitAt: toText(item.lastHitAt) || null,
  }));
}

/** 下架 / 恢复：**数据保留**，可随时恢复，不是删除 */
export async function setExemplarEnabledApi(payload: { id: string; enabled: boolean }): Promise<void> {
  await requestClient.post('/knowledge/exemplars/set-enabled', payload);
}

/* ───────────────────── 总览 ───────────────────── */

export type HealthLevel = 'good' | 'warn' | 'bad';

export interface QualityHealthIssue {
  key: string;
  level: HealthLevel;
  message: string;
}

export interface QualityHealth {
  level: HealthLevel;
  /** 后端已给中文标签，直接用，不要自己映射 */
  label: string;
  /** 一句话结论，适合当标题 */
  summary: string;
  issues: QualityHealthIssue[];
}

/**
 * 最近一次评测的摘要。
 *
 * 只保留「哪一次、覆盖多少」：可用率与结构通过率改从
 * `/ai/eval/regression/latest` 取 —— `schemaRate` / `broken` / `gatePassed` /
 * `apply*` 随结构漂移一起废弃，继续展示会显示早就没人更新的旧数。
 */
export interface QualityEvalSummary {
  hasRun: boolean;
  runId: string | null;
  generatedAt: string | null;
  totalCases: number;
  caseSetSize: number;
  /** 本次用例数 / 用例集总数；1 表示跑的是子集 */
  coverage: number;
  /**
   * 需求符合率：通过的「需求类断言条数」/ 断言总条数。
   * **null = 这次没测需求断言**（老 run / 纯结构用例集），不是 0。
   */
  requirementRate: number | null;
  requirementTotal: number;
}

export interface QualityRecentTask {
  taskId: string;
  status: string;
  mode: string;
  total: number;
  done: number;
  progress: number;
  stage: string;
  /** 阶段中文文案（可含动态内容）；极老数据为 null */
  stageText: string;
  runId: string | null;
  error: string | null;
  createdAt: string | null;
}

export interface QualityPending {
  /**
   * items 里 `status=pending` 的条数 —— 唯一的「待处理」口径。
   * `null` = 后端没取到（服务异常），与「真的是 0 条」必须分开，展示成「—」。
   * ⚠️ 正常情况下是字符串（Long 序列化），这里已转成 number。
   */
  items: number | null;
  /**
   * 待审**候选题**数（另一条链路，在「评测 → 题库」顶部）。
   * 与 `items` 不是一回事：`items` 是规则项，投放给 prompt；候选是题，给判分器。
   */
  candidates: number | null;
  activeTask: QualityRecentTask | null;
  recentTasks: QualityRecentTask[];
}

export interface QualityOverview {
  health: QualityHealth;
  growth: GrowthSummary;
  eval: QualityEvalSummary;
  pending: QualityPending;
  trend: GrowthTrendPoint[];
}

const HEALTH_LEVELS: HealthLevel[] = ['good', 'warn', 'bad'];

function toHealthLevel(value: unknown): HealthLevel {
  const text = toText(value);
  return (HEALTH_LEVELS as string[]).includes(text) ? (text as HealthLevel) : 'warn';
}

export function toQualityTask(raw: unknown): QualityRecentTask | null {
  if (!raw || typeof raw !== 'object') return null;
  const source = raw as Record<string, unknown>;
  const taskId = toText(source.taskId);
  if (!taskId) return null;
  return {
    taskId,
    status: toText(source.status),
    mode: toText(source.mode),
    total: toNumber(source.total),
    done: toNumber(source.done),
    progress: toNumber(source.progress),
    stage: toText(source.stage),
    stageText: toText(source.stageText),
    runId: toText(source.runId) || null,
    error: toText(source.error) || null,
    createdAt: toText(source.createdAt) || null,
  };
}

function toEvalSummary(raw: unknown): QualityEvalSummary {
  const source = (raw ?? {}) as Record<string, unknown>;
  return {
    hasRun: source.hasRun === true,
    runId: toText(source.runId) || null,
    generatedAt: toText(source.generatedAt) || null,
    totalCases: toNumber(source.totalCases),
    caseSetSize: toNumber(source.caseSetSize),
    coverage: toNumberOrNull(source.coverage) ?? 0,
    requirementRate: toNumberOrNull(source.requirementRate),
    requirementTotal: toNumber(source.requirementTotal),
  };
}

/** 总览聚合：一屏给结论。`growth` 与 summary 同构，直接复用同一套归一化 */
export async function getQualityOverviewApi(days = 30): Promise<QualityOverview | null> {
  const data = await requestClient.get<Record<string, unknown> | null>('/ai/quality/overview', {
    params: { days },
  });
  if (!data) return null;
  const health = (data.health ?? {}) as Record<string, unknown>;
  const pending = (data.pending ?? {}) as Record<string, unknown>;
  const recentTasks = Array.isArray(pending.recentTasks) ? pending.recentTasks : [];
  return {
    health: {
      level: toHealthLevel(health.level),
      label: toText(health.label),
      summary: toText(health.summary),
      issues: Array.isArray(health.issues)
        ? health.issues.map((item) => {
            const entry = (item ?? {}) as Record<string, unknown>;
            return {
              key: toText(entry.key),
              level: toHealthLevel(entry.level),
              message: toText(entry.message),
            };
          })
        : [],
    },
    // overview 里的 growth 是同一份 summary，走同一个归一化入口（缺键自动补）
    growth: toGrowthSummaryFrom(data.growth),
    eval: toEvalSummary(data.eval),
    pending: {
      items: toNumberOrNull(pending.items),
      candidates: toNumberOrNull(pending.candidates),
      activeTask: toQualityTask(pending.activeTask),
      recentTasks: recentTasks
        .map((item) => toQualityTask(item))
        .filter((item): item is QualityRecentTask => item !== null),
    },
    trend: Array.isArray(data.trend) ? data.trend.map((item) => toTrendPoint(item)) : [],
  };
}

/* ───────────────────── 采用率上报 ───────────────────── */

export type AdoptionAction = 'asIs' | 'edited' | 'discarded';

export interface AdoptionPayload {
  /**
   * Agent 场景用 runId（后端也接受 `traceId` 别名）。
   * 传了高优先级定位方式后**不会降级**：没命中就是 `updated=false`，不会按 conversationId 猜。
   */
  runId?: string;
  conversationId?: string;
  /** 助手消息 id（后端自 2026-11-26 统一叫 messageId，旧名仅输入容忍） */
  messageId?: string;
  action: AdoptionAction;
  /** 可选：改动比例（0~1）。暂不传也能用 */
  editedRatio?: number;
}

export interface AdoptionResult {
  updated: boolean;
  reason?: string;
  adoption: AdoptionAction | null;
  messageId?: string | null;
  traceId?: string | null;
  captured: boolean;
  sampleId: string | null;
  captureReason: string | null;
  /** 本次生成实际注入的记忆（最多几条）；updated=false 时通常为空 */
  memories: AdoptionMemory[];
}

export interface AdoptionMemory {
  id: string;
  title: string;
  kind: string;
  status: ItemStatus | null;
}

export function toAdoptionMemories(raw: unknown): AdoptionMemory[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      const entry = (item ?? {}) as Record<string, unknown>;
      const id = toText(entry.id);
      if (!id) return null;
      const statusText = toText(entry.status);
      return {
        id,
        title: toText(entry.title),
        kind: toText(entry.kind),
        status: (ITEM_STATUSES as string[]).includes(statusText) ? (statusText as ItemStatus) : null,
      };
    })
    .filter((item): item is AdoptionMemory => item !== null);
}

/**
 * 上报采用率。**埋点失败不能影响保存流程**：
 * 调用方用 `reportAdoptionSafe` 包一层，或者自己 catch 后静默。
 *
 * `updated=false` 是正常返回（没匹配到生成记录），不要当错误弹提示、也不要重试。
 */
export async function reportAdoptionApi(payload: AdoptionPayload): Promise<AdoptionResult | null> {
  const raw = await requestClient.post<Record<string, unknown> | null>('/ai/quality/adoption', payload);
  if (!raw) return null;
  return {
    updated: raw.updated === true,
    reason: toText(raw.reason) || undefined,
    adoption: (toText(raw.adoption) || null) as AdoptionAction | null,
    messageId: toText(raw.messageId) || null,
    traceId: toText(raw.traceId) || null,
    captured: raw.captured === true,
    sampleId: toText(raw.sampleId) || null,
    captureReason: toText(raw.captureReason) || null,
    memories: toAdoptionMemories(raw.memories),
  };
}

/** 埋点专用：吞掉所有失败，绝不让它影响保存 */
export async function reportAdoptionSafe(payload: AdoptionPayload): Promise<void> {
  try {
    await reportAdoptionApi(payload);
  } catch {
    // 埋点是旁路，静默失败
  }
}
