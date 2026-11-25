import { requestClient } from '@/api/request';

/**
 * 「生成质量」页 A~D 四个页签的数据层。
 *
 * 三条与直觉不符的契约（都实测确认过）：
 * 1. 部分计数是**字符串**（后端把 Long 序列化成字符串），归一化在这里统一转成 number；
 * 2. `growth/trend` 返回 `{ windowDays, sampleCount, points[], fingerprintChanged }`，
 *    不是裸数组，点内字段是 `fingerprintHash`；
 * 3. `variant/detail` 的 `baselineMetric` / `candidateMetric` / `delta` 是 **JSON 字符串**。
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

/** 采用率：`reported === 0` 表示「还没接埋点」，不是「没人用」 */
export interface GrowthAdoption {
  reported: number;
  asIsCount: number;
  editedCount: number;
  discardedCount: number;
  /** 未采集时为 null，不要显示 0% */
  adoptedRate: number | null;
  asIsRate: number | null;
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
  /** 零校验错误比例 0~1；分母是**成功样本** */
  errorFreeRate: number | null;
  /** `errorFreeRate` 的语义化别名（后端同值返回两个名字），新代码优先用它 */
  structureRate: number | null;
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
  topIssuePaths: Array<{ item: string; count: number }>;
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
  };
}

function toIssuePaths(raw: unknown): Array<{ item: string; count: number }> {
  return Array.isArray(raw)
    ? raw.map((item) => {
        const entry = (item ?? {}) as Record<string, unknown>;
        return { item: toText(entry.item), count: toNumber(entry.count) };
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
  };
}

export async function getGrowthSummaryApi(
  days = 7,
  options: { scene?: string; includeEval?: boolean } = {},
): Promise<GrowthSummary> {
  const data = await requestClient.get<Record<string, unknown> | null>('/ai/eval/growth/summary', {
    params: {
      days,
      scene: options.scene ?? 'page_',
      ...(options.includeEval ? { includeEval: true } : {}),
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
      ...(options.includeEval ? { includeEval: true } : {}),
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

/* ───────────────────────── B · 组件知识 ───────────────────────── */

export interface ComponentKnowledgeStats {
  /** 组件总数（后端返回字符串） */
  componentCount: number;
  avgConfidence: number;
  withUseWhenCount: number;
  withSemanticDescCount: number;
  /** useWhen 覆盖率 0~1；当前 0 = 待人工补全，不是缺陷 */
  useWhenCoverage: number;
}

export interface ObservationStats {
  observationCount: number;
  componentCount: number;
  /** 累计样本数（后端返回字符串） */
  sampleTotal: number;
  /** 偏差条数，与 conflicts 列表长度一致 */
  conflictCount: number;
}

export interface KnowledgeConflict {
  componentType: string;
  propPath: string;
  declaredType: string;
  observedType: string;
  sampleCount: number;
  /** 各类型出现次数，如 `{ boolean: 17 }` */
  typeCounts: Record<string, number>;
  /** 系统判断建议（该改契约还是该改提示词），原样展示 */
  hint: string;
}

export async function getComponentKnowledgeStatsApi(): Promise<ComponentKnowledgeStats> {
  const raw = (await requestClient.get<Record<string, unknown> | null>('/knowledge/components/knowledge/stats')) ?? {};
  return {
    componentCount: toNumber(raw.componentCount),
    avgConfidence: toNumberOrNull(raw.avgConfidence) ?? 0,
    withUseWhenCount: toNumber(raw.withUseWhenCount),
    withSemanticDescCount: toNumber(raw.withSemanticDescCount),
    useWhenCoverage: toNumberOrNull(raw.useWhenCoverage) ?? 0,
  };
}

export async function getObservationStatsApi(): Promise<ObservationStats> {
  const raw =
    (await requestClient.get<Record<string, unknown> | null>('/knowledge/components/observations/stats')) ?? {};
  return {
    observationCount: toNumber(raw.observationCount),
    componentCount: toNumber(raw.componentCount),
    sampleTotal: toNumber(raw.sampleTotal),
    conflictCount: toNumber(raw.conflictCount),
  };
}

export async function getKnowledgeConflictsApi(minSamples = 3): Promise<KnowledgeConflict[]> {
  const list =
    (await requestClient.get<Record<string, unknown>[] | null>('/knowledge/components/knowledge/conflicts', {
      params: { minSamples },
    })) ?? [];
  return list.map((item) => ({
    componentType: toText(item.componentType),
    propPath: toText(item.propPath),
    declaredType: toText(item.declaredType),
    observedType: toText(item.observedType),
    sampleCount: toNumber(item.sampleCount),
    typeCounts:
      item.typeCounts && typeof item.typeCounts === 'object' ? (item.typeCounts as Record<string, number>) : {},
    hint: toText(item.hint),
  }));
}

/* ───────────────────────── C · 范例池 ───────────────────────── */

export interface ExemplarStats {
  /** 池子大小 */
  exemplarCount: number;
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

export async function getExemplarStatsApi(): Promise<ExemplarStats> {
  const raw = (await requestClient.get<Record<string, unknown> | null>('/knowledge/exemplars/stats')) ?? {};
  return {
    exemplarCount: toNumber(raw.exemplarCount),
    moduleCount: toNumber(raw.moduleCount),
    hitTotal: toNumber(raw.hitTotal),
  };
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

/* ───────────────────────── D · 演进变体 ───────────────────────── */

export type VariantStatus = 'draft' | 'testing' | 'adopted' | 'rejected' | 'retired';

export const VARIANT_STATUS_ORDER: VariantStatus[] = ['draft', 'testing', 'adopted', 'rejected', 'retired'];

export interface VariantStats {
  counts: Record<VariantStatus, number>;
  total: number;
  /** false = 全局注入开关关闭，已采纳变体也不会注入 */
  injectEnabled: boolean;
}

export interface VariantItem {
  id: string;
  scope: string;
  content: string;
  status: VariantStatus;
  reason: string;
  version: number;
  decidedBy: string;
  createdAt: string;
  decidedAt: string | null;
  lastEvaluatedAt: string | null;
}

export interface VariantMetric {
  errorCount: number;
  warningCount: number;
  caseCount: number;
  invalid?: number;
  failed?: number;
}

export interface VariantDetail extends VariantItem {
  /** 后端的 JSON 字符串，已解析；解析失败为 null（原文保留在 rawMetric） */
  baselineMetric: VariantMetric | null;
  candidateMetric: VariantMetric | null;
  delta: { errorDelta: number; warningDelta: number } | null;
  /** 解析失败时的原文，用于降级展示 */
  rawMetric: { baseline: string; candidate: string; delta: string };
}

function toVariantStatus(value: unknown): VariantStatus {
  const text = toText(value);
  return (VARIANT_STATUS_ORDER as string[]).includes(text) ? (text as VariantStatus) : 'draft';
}

function toVariantItem(raw: Record<string, unknown>): VariantItem {
  return {
    id: toText(raw.id),
    scope: toText(raw.scope),
    content: toText(raw.content),
    status: toVariantStatus(raw.status),
    reason: toText(raw.reason),
    version: toNumber(raw.version),
    decidedBy: toText(raw.decidedBy),
    createdAt: toText(raw.createdAt),
    decidedAt: toText(raw.decidedAt) || null,
    lastEvaluatedAt: toText(raw.lastEvaluatedAt) || null,
  };
}

export async function getVariantStatsApi(): Promise<VariantStats> {
  const raw = (await requestClient.get<Record<string, unknown> | null>('/ai/eval/variant/stats')) ?? {};
  const countsRaw = (raw.counts ?? {}) as Record<string, unknown>;
  const counts = {} as Record<VariantStatus, number>;
  VARIANT_STATUS_ORDER.forEach((status) => {
    counts[status] = toNumber(countsRaw[status]);
  });
  return {
    counts,
    total: toNumber(raw.total),
    injectEnabled: raw.injectEnabled !== false,
  };
}

export async function listVariantsApi(status?: VariantStatus): Promise<VariantItem[]> {
  const raw =
    (await requestClient.get<Record<string, unknown> | null>('/ai/eval/variant/list', {
      params: status ? { status } : {},
    })) ?? {};
  const list = Array.isArray(raw.list) ? raw.list : [];
  return list.map((item) => toVariantItem((item ?? {}) as Record<string, unknown>));
}

/**
 * 变体详情归一化。
 *
 * `detail` / `decide` / `propose` 三个接口**都回传完整对象**（含三个指标），
 * 列表接口则不回 —— 这是设计。所以三处必须共用这一个入口，
 * 否则「详情里有指标、裁决后指标消失」，看起来像数据被丢了。
 *
 * 指标既是结构化对象（新）也可能是 JSON 字符串（旧），`parseMetricJson` 两种都认。
 */
export function toVariantDetail(raw: unknown): VariantDetail | null {
  if (!raw || typeof raw !== 'object') return null;
  const source = raw as Record<string, unknown>;
  const baseline = parseMetricJson(source.baselineMetric);
  const candidate = parseMetricJson(source.candidateMetric);
  const delta = parseMetricJson(source.delta);
  return {
    ...toVariantItem(source),
    baselineMetric: toMetric(baseline.parsed),
    candidateMetric: toMetric(candidate.parsed),
    delta: delta.parsed
      ? {
          errorDelta: toNumber(delta.parsed.errorDelta),
          warningDelta: toNumber(delta.parsed.warningDelta),
        }
      : null,
    rawMetric: { baseline: baseline.raw, candidate: candidate.raw, delta: delta.raw },
  };
}

export async function getVariantDetailApi(id: string): Promise<VariantDetail | null> {
  const raw = await requestClient.get<Record<string, unknown> | null>('/ai/eval/variant/detail', { params: { id } });
  return toVariantDetail(raw);
}

function toMetric(value: Record<string, number> | null): VariantMetric | null {
  if (!value) return null;
  return {
    errorCount: toNumber(value.errorCount),
    warningCount: toNumber(value.warningCount),
    caseCount: toNumber(value.caseCount),
    ...(value.invalid === undefined ? {} : { invalid: toNumber(value.invalid) }),
    ...(value.failed === undefined ? {} : { failed: toNumber(value.failed) }),
  };
}

/** 提出候选：不直接生效，进 draft 等待裁决 */
export async function proposeVariantApi(payload: {
  scope: string;
  content: string;
  reason: string;
}): Promise<VariantDetail | null> {
  const raw = await requestClient.post<Record<string, unknown> | null>('/ai/eval/variant/propose', payload);
  return toVariantDetail(raw);
}

/**
 * 人工裁决（直接生效，不经过验证）。
 *
 * ⚠️ `adopt` 会**立即注入所有生产生成**。想先验证请走 A/B（`runs/start` 的 `mode: 'ab'`），
 * 由后端跑两臂后自动裁决。
 */
export async function decideVariantApi(payload: {
  id: string;
  action: 'adopt' | 'reject' | 'retire' | 'test';
}): Promise<VariantDetail | null> {
  const raw = await requestClient.post<Record<string, unknown> | null>('/ai/eval/variant/decide', payload);
  return toVariantDetail(raw);
}

/* ───────────────────── 组件知识 · 运维 ───────────────────── */

/**
 * 按真实生成观测修正组件契约。
 *
 * ⚠️ 这是**唯一会真改系统行为**的调用：它会覆盖契约派生结果，影响后续所有页面生成。
 * 调用方必须二次确认，并把「将处理多少条偏差」写清楚。
 */
export async function reconcileComponentKnowledgeApi(minSamples = 10): Promise<void> {
  await requestClient.post('/knowledge/components/knowledge/reconcile', null, { params: { minSamples } });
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

/** 最近一次评测的摘要；`applyAvailable` 是判断「应用烟测跑没跑」的唯一正确依据 */
export interface QualityEvalSummary {
  hasRun: boolean;
  runId: string | null;
  generatedAt: string | null;
  schemaRate: number | null;
  applyRate: number | null;
  applyTotal: number;
  /** 新增字段：`false` 表示没跑应用烟测，此时 applyRate 仍是 0（历史包袱），必须用它判断 */
  applyAvailable: boolean;
  gatePassed: boolean;
  totalCases: number;
  caseSetSize: number;
  /** 本次用例数 / 用例集总数；1 表示跑的是子集 */
  coverage: number;
  driftCases: number;
  breaking: number;
  driftMissing: boolean;
  alert: { enabled: boolean; configured: boolean };
}

export interface QualityRecentTask {
  taskId: string;
  status: string;
  mode: string;
  total: number;
  done: number;
  progress: number;
  stage: string;
  runId: string | null;
  error: string | null;
  createdAt: string | null;
}

export interface QualityPending {
  /** ⚠️ 后端返回字符串（Long 序列化），这里已转成 number */
  suggestions: number;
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
    runId: toText(source.runId) || null,
    error: toText(source.error) || null,
    createdAt: toText(source.createdAt) || null,
  };
}

function toEvalSummary(raw: unknown): QualityEvalSummary {
  const source = (raw ?? {}) as Record<string, unknown>;
  const alert = (source.alert ?? {}) as Record<string, unknown>;
  return {
    hasRun: source.hasRun === true,
    runId: toText(source.runId) || null,
    generatedAt: toText(source.generatedAt) || null,
    schemaRate: toNumberOrNull(source.schemaRate),
    applyRate: toNumberOrNull(source.applyRate),
    applyTotal: toNumber(source.applyTotal),
    applyAvailable: source.applyAvailable === true,
    gatePassed: source.gatePassed === true,
    totalCases: toNumber(source.totalCases),
    caseSetSize: toNumber(source.caseSetSize),
    coverage: toNumberOrNull(source.coverage) ?? 0,
    driftCases: toNumber(source.driftCases),
    breaking: toNumber(source.breaking),
    driftMissing: source.driftMissing === true,
    alert: { enabled: alert.enabled === true, configured: alert.configured === true },
  };
}

/** 总览聚合：一屏给结论。`growth` 与 summary 同构，直接复用同一套归一化 */
export async function getQualityOverviewApi(days = 7): Promise<QualityOverview | null> {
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
      suggestions: toNumber(pending.suggestions),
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
  assistantMessageId?: string;
  action: AdoptionAction;
  /** 可选：改动比例（0~1）。暂不传也能用 */
  editedRatio?: number;
}

export interface AdoptionResult {
  updated: boolean;
  reason?: string;
  adoption: AdoptionAction | null;
  assistantMessageId?: string | null;
  traceId?: string | null;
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
    assistantMessageId: toText(raw.assistantMessageId) || null,
    traceId: toText(raw.traceId) || null,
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

/* ───────────────────── 建议队列 ───────────────────── */

export type SuggestionStatus = 'pending' | 'accepted' | 'ignored';
export type SuggestionVerdict = 'pending' | 'effective' | 'no_effect' | 'worse' | 'unknown';

export interface QualitySuggestion {
  id: string;
  type: string;
  title: string;
  evidence: string;
  action: string;
  /** ⚠️ 后端的 JSON **字符串**，已在这里解析；解析失败为 null */
  actionPayload: Record<string, unknown> | null;
  actionPayloadRaw: string;
  targetDimension: string;
  baselineValue: number | null;
  effectValue: number | null;
  effectDelta: number | null;
  verdict: SuggestionVerdict;
  status: SuggestionStatus;
  createdAt: string | null;
  decidedAt: string | null;
  decidedBy: string | null;
  effectDueAt: string | null;
  effectCheckedAt: string | null;
}

const SUGGESTION_STATUSES: SuggestionStatus[] = ['pending', 'accepted', 'ignored'];
const SUGGESTION_VERDICTS: SuggestionVerdict[] = ['pending', 'effective', 'no_effect', 'worse', 'unknown'];

function toSuggestionStatus(value: unknown): SuggestionStatus {
  const text = toText(value);
  return (SUGGESTION_STATUSES as string[]).includes(text) ? (text as SuggestionStatus) : 'pending';
}

function toSuggestionVerdict(value: unknown): SuggestionVerdict {
  const text = toText(value);
  return (SUGGESTION_VERDICTS as string[]).includes(text) ? (text as SuggestionVerdict) : 'unknown';
}

export function toQualitySuggestion(raw: unknown): QualitySuggestion | null {
  if (!raw || typeof raw !== 'object') return null;
  const source = raw as Record<string, unknown>;
  const id = toText(source.id);
  if (!id) return null;
  const actionPayloadRaw = toText(source.actionPayload);
  const parsed = actionPayloadRaw ? parseMetricJson(actionPayloadRaw) : { parsed: null, raw: '' };
  return {
    id,
    type: toText(source.type),
    title: toText(source.title),
    evidence: toText(source.evidence),
    action: toText(source.action),
    actionPayload: (parsed.parsed as Record<string, unknown> | null) ?? null,
    actionPayloadRaw,
    targetDimension: toText(source.targetDimension),
    baselineValue: toNumberOrNull(source.baselineValue),
    effectValue: toNumberOrNull(source.effectValue),
    effectDelta: toNumberOrNull(source.effectDelta),
    verdict: toSuggestionVerdict(source.verdict),
    status: toSuggestionStatus(source.status),
    createdAt: toText(source.createdAt) || null,
    decidedAt: toText(source.decidedAt) || null,
    decidedBy: toText(source.decidedBy) || null,
    effectDueAt: toText(source.effectDueAt) || null,
    effectCheckedAt: toText(source.effectCheckedAt) || null,
  };
}

export async function listSuggestionsApi(
  status: SuggestionStatus | '' = 'pending',
): Promise<{ list: QualitySuggestion[]; total: number }> {
  const raw =
    (await requestClient.get<Record<string, unknown> | null>('/ai/quality/suggestions', {
      params: status ? { status } : {},
    })) ?? {};
  const list = Array.isArray(raw.list) ? raw.list : [];
  return {
    list: list.map((item) => toQualitySuggestion(item)).filter((item): item is QualitySuggestion => item !== null),
    total: toNumber(raw.total),
  };
}

export interface SuggestionStats {
  counts: Record<SuggestionStatus, number>;
  verdicts: Record<SuggestionVerdict, number>;
}

export async function getSuggestionStatsApi(): Promise<SuggestionStats> {
  const raw = (await requestClient.get<Record<string, unknown> | null>('/ai/quality/suggestions/stats')) ?? {};
  // ⚠️ counts 的值后端返回字符串、verdicts 是 number：统一转数值
  const counts = toCountMap(raw.counts);
  const verdicts = toCountMap(raw.verdicts);
  return {
    counts: {
      pending: counts.pending ?? 0,
      accepted: counts.accepted ?? 0,
      ignored: counts.ignored ?? 0,
    },
    verdicts: {
      pending: verdicts.pending ?? 0,
      effective: verdicts.effective ?? 0,
      no_effect: verdicts.no_effect ?? 0,
      worse: verdicts.worse ?? 0,
      unknown: verdicts.unknown ?? 0,
    },
  };
}

export async function generateSuggestionsApi(days = 7): Promise<void> {
  await requestClient.post('/ai/quality/suggestions/generate', { days });
}

export async function decideSuggestionApi(payload: { id: string; action: 'accept' | 'ignore' }): Promise<void> {
  await requestClient.post('/ai/quality/suggestions/decide', payload);
}
