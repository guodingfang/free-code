import { requestClient } from '@/api/request';

/**
 * 自成长台账（`/api/ai/quality/items/**`）。
 *
 * 所有「能改生成行为的东西」只有这一个来源：自动挖掘 / 评测失败 / 建议采纳 / 人工新增。
 * 旧接口 `/quality/lessons/*` 与 `/eval/variant/*` 已删除，不要再调。
 *
 * 三条与直觉不符的契约：
 * 1. `effectDelta` = `effectRate - baselineRate`，**负数才是变好**；
 * 2. `injectionCount` 是累计注入次数，`effectSamples` 是当前回写窗口内样本数，两者不能互相解释；
 * 3. `verdict = unmeasurable` 是「永远等不到结论」，不是「还在观察」。
 */

export type ItemStatus = 'pending' | 'active' | 'retired';
export type ItemSource = 'auto-metric' | 'auto-eval' | 'auto-sample' | 'auto-suggestion' | 'manual';
export type ItemType = 'RULE' | 'VARIANT' | 'EXEMPLAR';
export type ItemLayer = 'plan' | 'act' | 'reason';
export type ItemVerdict = 'pending' | 'effective' | 'no_effect' | 'worse' | 'unmeasurable' | 'unknown';
export type ItemDecideAction = 'activate' | 'retire' | 'ignore';

export const ITEM_STATUSES: ItemStatus[] = ['pending', 'active', 'retired'];
export const ITEM_SOURCES: ItemSource[] = ['auto-metric', 'auto-eval', 'auto-sample', 'auto-suggestion', 'manual'];
export const ITEM_TYPES: ItemType[] = ['RULE', 'VARIANT', 'EXEMPLAR'];
export const ITEM_LAYERS: ItemLayer[] = ['plan', 'act', 'reason'];
export const ITEM_VERDICTS: ItemVerdict[] = ['pending', 'effective', 'no_effect', 'worse', 'unmeasurable', 'unknown'];

/**
 * 证据块**形状不固定**（实测四种）：`{count,runId,check,samples}`、
 * `{count,days,firstSeen,lastSeen,samples}`、`{abBaseline,abCandidate,...}`、空对象。
 * 只有 `samples` 能展开成列表，其余字段按可选处理，缺省时回退 item 级的 count/days。
 */
/** 生命周期事件：`event ∈ activated / retired / revived / ignored` */
export interface ItemHistoryEntry {
  event: string;
  at: string;
  by: string;
  reason: string;
}

export interface ItemEvidence {
  count: number;
  days: number | null;
  firstSeen: string | null;
  lastSeen: string | null;
  runId: string;
  check: string;
  samples: string[];
}

export interface Item {
  id: string;
  dedupKey: string;
  type: ItemType;
  /** 稳定枚举：PROP_TYPE / UNKNOWN_PROP / UNKNOWN_DICT / CHILD_TYPE / DATA_BINDING / REQUIREMENT / EVAL_CHECK / ACTION */
  kind: string;
  /** 认不出的来源返回 null：未知来源不能被当成 manual（否则会给出可编辑/自动生效的错觉） */
  source: ItemSource | null;
  status: ItemStatus;
  title: string;
  /** 正文；`pending` 项可能为空，空正文不能直接启用 */
  text: string;
  /** 给人看的补充说明，不注入 */
  note: string;
  layers: ItemLayer[];
  appliesTo: string[];
  whenKeywords: string[];
  component: string | null;
  propPath: string | null;
  evidence: ItemEvidence | null;
  evidenceCount: number;
  evidenceDays: number;
  targetCodes: string[];
  targetDimension: string | null;
  /** 不可度量时后端给的一句话，页面直接显示 */
  effectNote: string | null;
  /** 累计注入次数，单调递增 */
  injectionCount: number;
  lastInjectedAt: string | null;
  baselineRate: number | null;
  effectRate: number | null;
  /** 当前回写窗口内的样本数（不是累计注入次数） */
  effectSamples: number;
  /** `effectRate - baselineRate`；负数 = 目标错误率下降 = 变好 */
  effectDelta: number | null;
  verdict: ItemVerdict;
  verdictAt: string | null;
  /** 连续判定为 effective 的次数（强化门槛） */
  effectiveStreak: number;
  /**
   * 后端算好的「现在能不能启用」。按钮 disabled 直接用它 ——
   * 状态规则一旦有两份实现，迟早出现「按钮可点但接口回 1200」。
   */
  canActivate: boolean;
  /** 不能启用的原因文案，**直接显示，不要自己编** */
  cannotActivateReason: string | null;
  /** 生命周期记录（激活 / 停用 / 恢复 / 忽略），最多 20 条 */
  history: ItemHistoryEntry[];
  revivedCount: number;
  lastRevivedAt: string | null;
  lastRevivedBy: string | null;
  decidedBy: string;
  createdAt: string | null;
  activatedAt: string | null;
  retiredAt: string | null;
  retiredReason: string | null;
  version: number;
}

export interface ItemStats {
  counts: Record<ItemStatus, number>;
  activeBySource: Record<ItemSource, number>;
  verdicts: Record<ItemVerdict, number>;
  /** false = 注入已全局关闭，页头要提示 */
  enabled: boolean;
}

export interface ItemListQuery {
  status?: ItemStatus | '';
  type?: ItemType | '';
  source?: ItemSource | '';
}

export interface ItemPreviewLesson {
  id: string;
  type: ItemType;
  kind: string;
  source: ItemSource | null;
  text: string;
  targetCodes: string[];
  injectionCount: number;
}

export interface ItemConflict {
  aId: string;
  bId: string;
  reason: string;
}

/** 单条条目的闸门：按**实际注入顺序**返回，第一个 `passed=false` 的就是「为什么没进」 */
export interface ItemPreviewGate {
  name: string;
  passed: boolean;
  detail: string;
}

/**
 * 预览结果：**不写库、不计数**。
 *
 * `block` 是模型真正会读到的原文（含 `[本平台已知缺陷]` / `[额外要求]` 两个段标题），
 * 传了 `itemId` 时另有 `target.gates` 逐闸门解释「为什么没进」。
 */
export interface ItemPreview {
  layer: ItemLayer;
  scene: string;
  maxLessons: number;
  count: number;
  chars: number;
  lessons: ItemPreviewLesson[];
  /** 模型会读到的原文；早先版本没有这个字段 */
  block: string;
  exemplarIds: string[];
  conflicts: ItemConflict[];
  /** 仅当请求带 `itemId` 时返回 */
  target: ItemPreviewTarget | null;
}

export interface ItemPreviewTarget {
  id: string;
  injected: boolean;
  gates: ItemPreviewGate[];
}

/**
 * 立即挖掘的返回。
 *
 * 它**只产出规则项**（`scope: 'rules'`），碰都不碰候选题 —— 后者是另一条链路
 * （评测域的 `ai_quality_candidates`）。两个链路的名字都叫「候选」是历史遗留，
 * 所以 `refreshed` 绝不能拿来当「待处理」说：它只是既有项被归正。
 */
export interface ItemRefreshResult {
  windowDays: number;
  /** 本次产出的产物类型：恒为 `rules`（规则项，不是候选题） */
  scope: string;
  /** 新建的规则项（可能直接 active，取决于来源是否自动启用） */
  created: number;
  /** 既有项被「归正」（重算派生字段），与待处理无关 */
  refreshed: number;
  skipped: number;
  /** 本次触及的聚类数（含证据不足没成项的） */
  clusters: number;
  /** 挖掘后「待处理规则项」的真实条数；null = 没取到 */
  pendingAfter: number | null;
  /** 待审候选题数（另一条链路，在「评测」） */
  candidatesAfter: number | null;
}

export interface ItemEffectsResult {
  checked: number;
  effective: number;
  noEffect: number;
  worse: number;
  pending: number;
  retired: number;
}

/** 最近命中里的一条记忆：`missing=true` 表示生成埋点里引用的记忆已被删除，行仍要保留 */
export interface MemoryUsageItemRef {
  id: string;
  title: string;
  kind: string;
  status: ItemStatus | null;
  missing: boolean;
}

export interface MemoryUsageRecord {
  messageId: string;
  traceId: string | null;
  scene: string;
  /** user / eval / unknown（后端原始值可能为 null） */
  source: string;
  createdAt: string;
  items: MemoryUsageItemRef[];
}

export interface MemoryUsages {
  days: number;
  limit: number;
  /** null = 取不到（unavailable），不能显示成 0 */
  total: number | null;
  hitTotal: number | null;
  bySource: Record<string, number>;
  usages: MemoryUsageRecord[];
  /** 整体取不到：前端显示「取不到」，绝不显示 0 */
  unavailable: boolean;
}

function toUsageItemRef(raw: unknown): MemoryUsageItemRef | null {
  if (!raw || typeof raw !== 'object') return null;
  const source = raw as Record<string, unknown>;
  const id = toText(source.id);
  const title = toText(source.title);
  if (!id && !title) return null;
  const statusText = toText(source.status);
  return {
    id,
    title,
    kind: toText(source.kind),
    status: (ITEM_STATUSES as string[]).includes(statusText) ? (statusText as ItemStatus) : null,
    missing: source.missing === true,
  };
}

/** 最近命中归一化：total / hitTotal 允许为 null（unavailable 时后端整体不可读） */
export function toMemoryUsages(raw: unknown, fallbackDays = 30, fallbackLimit = 20): MemoryUsages {
  if (!raw || typeof raw !== 'object') {
    return {
      days: fallbackDays,
      limit: fallbackLimit,
      total: null,
      hitTotal: null,
      bySource: {},
      usages: [],
      unavailable: true,
    };
  }
  const source = raw as Record<string, unknown>;
  const unavailable = source.unavailable === true;
  const bySource: Record<string, number> = {};
  const bySourceRaw = (source.bySource ?? {}) as Record<string, unknown>;
  Object.entries(bySourceRaw).forEach(([key, value]) => {
    bySource[key] = toNumber(value);
  });
  const usages = Array.isArray(source.usages) ? source.usages : [];
  return {
    days: toNumber(source.days) || fallbackDays,
    limit: toNumber(source.limit) || fallbackLimit,
    total: unavailable ? null : toNumberOrNull(source.total),
    hitTotal: unavailable ? null : toNumberOrNull(source.hitTotal),
    bySource,
    usages: usages.map((item) => {
      const entry = (item ?? {}) as Record<string, unknown>;
      const items = Array.isArray(entry.items) ? entry.items : [];
      return {
        messageId: toText(entry.messageId),
        traceId: toText(entry.traceId) || null,
        scene: toText(entry.scene),
        // null 记 unknown：不把无来源的记录丢出统计
        source: toText(entry.source) || 'unknown',
        createdAt: toText(entry.createdAt),
        items: items.map(toUsageItemRef).filter((item): item is MemoryUsageItemRef => item !== null),
      };
    }),
    unavailable,
  };
}

/** 最近哪些生成用到了哪些记忆（只读，不返回 prompt/schema） */
export async function getMemoryUsagesApi(days = 30, limit = 20): Promise<MemoryUsages> {
  const raw = await requestClient.get<Record<string, unknown> | null>('/ai/quality/items/usages', {
    params: { days, limit },
  });
  return toMemoryUsages(raw, days, limit);
}

export interface ItemBatchResultItem {
  id: string;
  ok: boolean;
  status: ItemStatus | null;
  message: string;
}

export interface ItemBatchResult {
  total: number;
  succeeded: number;
  failed: number;
  results: ItemBatchResultItem[];
}

export interface ItemCreatePayload {
  /**
   * 语义（缺陷 / 要求）——决定注入段落。
   * **不要传 `type`**：后端按正文长度自动推导（≤200 → RULE，>200 → VARIANT）。
   */
  kind?: string;
  title?: string;
  text: string;
  layers?: ItemLayer[];
  appliesTo?: string[];
  whenKeywords?: string[];
  component?: string;
  targetCodes?: string[];
  note?: string;
}

/** 编辑只允许改正文与注入条件；`source` / `status` 不由前端改 */
export type ItemUpdatePayload = ItemCreatePayload;

const toText = (value: unknown): string => (typeof value === 'string' ? value : value == null ? '' : String(value));
const toNumber = (value: unknown): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};
/** null / 缺字段 / 非数字都返回 null：「没测」与「0」在比率上语义完全不同 */
const toNumberOrNull = (value: unknown): number | null => {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};
const toTextArray = (value: unknown): string[] =>
  Array.isArray(value) ? value.map((item) => toText(item)).filter(Boolean) : [];

function toEnum<T extends string>(value: unknown, allowed: T[], fallback: T): T {
  const text = toText(value);
  return (allowed as string[]).includes(text) ? (text as T) : fallback;
}

function toSource(value: unknown): ItemSource | null {
  const text = toText(value);
  return (ITEM_SOURCES as string[]).includes(text) ? (text as ItemSource) : null;
}

/** 未知层直接丢掉：宁可少注入一层，也不要让 UI 出现没定义的徽标 */
function toLayers(value: unknown): ItemLayer[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => toText(item))
    .filter((item): item is ItemLayer => (ITEM_LAYERS as string[]).includes(item));
}

function toHistory(raw: unknown): ItemHistoryEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => {
    const entry = (item ?? {}) as Record<string, unknown>;
    return {
      event: toText(entry.event),
      at: toText(entry.at),
      by: toText(entry.by),
      reason: toText(entry.reason),
    };
  });
}

function toEvidence(raw: unknown): ItemEvidence | null {
  if (!raw || typeof raw !== 'object') return null;
  const source = raw as Record<string, unknown>;
  return {
    count: toNumber(source.count),
    days: toNumberOrNull(source.days),
    firstSeen: toText(source.firstSeen) || null,
    lastSeen: toText(source.lastSeen) || null,
    runId: toText(source.runId),
    check: toText(source.check),
    // samples 可能是字符串，也可能是对象：统一压成可读文本，避免 [object Object]
    samples: Array.isArray(source.samples)
      ? source.samples
          .map((item) => (typeof item === 'string' ? item : item == null ? '' : JSON.stringify(item)))
          .filter(Boolean)
      : [],
  };
}

export function toItem(raw: unknown): Item | null {
  if (!raw || typeof raw !== 'object') return null;
  const source = raw as Record<string, unknown>;
  const id = toText(source.id);
  if (!id) return null;
  return {
    id,
    dedupKey: toText(source.dedupKey),
    type: toEnum(source.type, ITEM_TYPES, 'RULE'),
    kind: toText(source.kind),
    source: toSource(source.source),
    status: toEnum(source.status, ITEM_STATUSES, 'pending'),
    title: toText(source.title),
    text: toText(source.text),
    note: toText(source.note),
    layers: toLayers(source.layers),
    appliesTo: toTextArray(source.appliesTo),
    whenKeywords: toTextArray(source.whenKeywords),
    component: toText(source.component) || null,
    propPath: toText(source.propPath) || null,
    evidence: toEvidence(source.evidence),
    evidenceCount: toNumber(source.evidenceCount),
    evidenceDays: toNumber(source.evidenceDays),
    targetCodes: toTextArray(source.targetCodes),
    targetDimension: toText(source.targetDimension) || null,
    effectNote: toText(source.effectNote) || null,
    injectionCount: toNumber(source.injectionCount),
    lastInjectedAt: toText(source.lastInjectedAt) || null,
    baselineRate: toNumberOrNull(source.baselineRate),
    effectRate: toNumberOrNull(source.effectRate),
    effectSamples: toNumber(source.effectSamples),
    effectDelta: toNumberOrNull(source.effectDelta),
    verdict: toEnum(source.verdict, ITEM_VERDICTS, 'unknown'),
    verdictAt: toText(source.verdictAt) || null,
    effectiveStreak: toNumber(source.effectiveStreak),
    canActivate: source.canActivate === true,
    cannotActivateReason: toText(source.cannotActivateReason) || null,
    history: toHistory(source.history),
    revivedCount: toNumber(source.revivedCount),
    lastRevivedAt: toText(source.lastRevivedAt) || null,
    lastRevivedBy: toText(source.lastRevivedBy) || null,
    decidedBy: toText(source.decidedBy),
    createdAt: toText(source.createdAt) || null,
    activatedAt: toText(source.activatedAt) || null,
    retiredAt: toText(source.retiredAt) || null,
    retiredReason: toText(source.retiredReason) || null,
    version: toNumber(source.version),
  };
}

function toCountMap(raw: unknown, keys: string[]): Record<string, number> {
  const source = (raw ?? {}) as Record<string, unknown>;
  const result: Record<string, number> = {};
  keys.forEach((key) => {
    result[key] = toNumber(source[key]);
  });
  return result;
}

export async function listItemsApi(query: ItemListQuery = {}): Promise<{ list: Item[]; total: number }> {
  const raw =
    (await requestClient.get<Record<string, unknown> | null>('/ai/quality/items', {
      params: {
        ...(query.status ? { status: query.status } : {}),
        ...(query.type ? { type: query.type } : {}),
        ...(query.source ? { source: query.source } : {}),
      },
    })) ?? {};
  const list = Array.isArray(raw.list) ? raw.list : [];
  return {
    list: list.map((item) => toItem(item)).filter((item): item is Item => item !== null),
    total: toNumber(raw.total),
  };
}

/** 统计：`counts` 是字符串（Long 序列化），`verdicts` 是数字，统一在这里转 */
export async function getItemStatsApi(): Promise<ItemStats> {
  const raw = (await requestClient.get<Record<string, unknown> | null>('/ai/quality/items/stats')) ?? {};
  const counts = toCountMap(raw.counts, ITEM_STATUSES);
  const activeBySource = toCountMap(raw.activeBySource, ITEM_SOURCES);
  const verdicts = toCountMap(raw.verdicts, ITEM_VERDICTS);
  return {
    counts: {
      pending: counts.pending ?? 0,
      active: counts.active ?? 0,
      retired: counts.retired ?? 0,
    },
    activeBySource: {
      'auto-metric': activeBySource['auto-metric'] ?? 0,
      'auto-eval': activeBySource['auto-eval'] ?? 0,
      'auto-sample': activeBySource['auto-sample'] ?? 0,
      'auto-suggestion': activeBySource['auto-suggestion'] ?? 0,
      manual: activeBySource.manual ?? 0,
    },
    verdicts: {
      pending: verdicts.pending ?? 0,
      effective: verdicts.effective ?? 0,
      no_effect: verdicts.no_effect ?? 0,
      worse: verdicts.worse ?? 0,
      unmeasurable: verdicts.unmeasurable ?? 0,
      unknown: verdicts.unknown ?? 0,
    },
    enabled: raw.enabled !== false,
  };
}

/** 手动新增**直接生效**（status=active），没有「待处理」这一步 */
export async function createItemApi(payload: ItemCreatePayload): Promise<Item | null> {
  const raw = await requestClient.post<Record<string, unknown> | null>('/ai/quality/items', payload);
  return toItem(raw);
}

/** 只有 `source=manual` 或任意 `pending` 项可编辑；其它返回 1200 */
export async function updateItemApi(id: string, payload: ItemUpdatePayload): Promise<Item | null> {
  const raw = await requestClient.put<Record<string, unknown> | null>(
    `/ai/quality/items/${encodeURIComponent(id)}`,
    payload,
  );
  return toItem(raw);
}

export interface ItemDecidePayload {
  id: string;
  action: ItemDecideAction;
  /** `activate` 时正文为空必须补；也用于顺便修正正文 */
  text?: string;
  reason?: string;
}

export interface ItemDecideResult {
  id: string;
  status: ItemStatus;
  text: string;
}

/** 裁决只回传 `{ id, status, text }`，不是完整 Item —— 调用方要重拉列表拿新证据 */
export async function decideItemApi(payload: ItemDecidePayload): Promise<ItemDecideResult | null> {
  const raw = await requestClient.post<Record<string, unknown> | null>(
    `/ai/quality/items/${encodeURIComponent(payload.id)}/decide`,
    {
      action: payload.action,
      ...(payload.text ? { text: payload.text } : {}),
      ...(payload.reason ? { reason: payload.reason } : {}),
    },
  );
  if (!raw) return null;
  return {
    id: toText(raw.id),
    status: toEnum(raw.status, ITEM_STATUSES, 'pending'),
    text: toText(raw.text),
  };
}

/** 批量裁决**不整体回滚**：逐条返回，页面要展示「N 条成功 / M 条失败」 */
export async function decideItemsBatchApi(payload: {
  ids: string[];
  action: ItemDecideAction;
}): Promise<ItemBatchResult> {
  const raw =
    (await requestClient.post<Record<string, unknown> | null>('/ai/quality/items/decide-batch', payload)) ?? {};
  const results = Array.isArray(raw.results) ? raw.results : [];
  return {
    total: toNumber(raw.total),
    succeeded: toNumber(raw.succeeded),
    failed: toNumber(raw.failed),
    results: results.map((item) => {
      const entry = (item ?? {}) as Record<string, unknown>;
      return {
        id: toText(entry.id),
        ok: entry.ok === true,
        status: (ITEM_STATUSES as string[]).includes(toText(entry.status))
          ? (toText(entry.status) as ItemStatus)
          : null,
        message: toText(entry.message),
      };
    }),
  };
}

/** 预览：唯一能回答「我刚采纳的那条，下次生成真的会进去吗」的手段 */
export async function previewItemsApi(payload: {
  layer: ItemLayer;
  scene: string;
  message: string;
  pageSchema?: unknown;
  /** 带上它才会返回 `target.gates`：逐闸门回答「这一条为什么没进」 */
  itemId?: string;
}): Promise<ItemPreview | null> {
  const raw = await requestClient.post<Record<string, unknown> | null>('/ai/quality/items/preview', {
    layer: payload.layer,
    scene: payload.scene,
    message: payload.message,
    pageSchema: payload.pageSchema ?? null,
    ...(payload.itemId ? { itemId: payload.itemId } : {}),
  });
  if (!raw) return null;
  const lessons = Array.isArray(raw.lessons) ? raw.lessons : [];
  const conflicts = Array.isArray(raw.conflicts) ? raw.conflicts : [];
  return {
    layer: toEnum(raw.layer, ITEM_LAYERS, payload.layer),
    scene: toText(raw.scene),
    maxLessons: toNumber(raw.maxLessons),
    count: toNumber(raw.count),
    chars: toNumber(raw.chars),
    lessons: lessons.map((item) => {
      const entry = (item ?? {}) as Record<string, unknown>;
      return {
        id: toText(entry.id),
        type: toEnum(entry.type, ITEM_TYPES, 'RULE'),
        kind: toText(entry.kind),
        source: toSource(entry.source),
        text: toText(entry.text),
        targetCodes: toTextArray(entry.targetCodes),
        injectionCount: toNumber(entry.injectionCount),
      };
    }),
    block: toText(raw.block),
    exemplarIds: toTextArray(raw.exemplarIds),
    conflicts: conflicts.map((item) => {
      const entry = (item ?? {}) as Record<string, unknown>;
      return { aId: toText(entry.aId), bId: toText(entry.bId), reason: toText(entry.reason) };
    }),
    target: toPreviewTarget(raw.target),
  };
}

/** 导出便于单测：闸门顺序就是后端给的实际注入顺序，前端不能重排 */
export function toPreviewTarget(raw: unknown): ItemPreviewTarget | null {
  if (!raw || typeof raw !== 'object') return null;
  const source = raw as Record<string, unknown>;
  const gates = Array.isArray(source.gates) ? source.gates : [];
  return {
    id: toText(source.id),
    injected: source.injected === true,
    gates: gates.map((item) => {
      const entry = (item ?? {}) as Record<string, unknown>;
      return { name: toText(entry.name), passed: entry.passed === true, detail: toText(entry.detail) };
    }),
  };
}

/** 立即挖掘：幂等，可重跑；不重置人工裁决 */
export async function refreshItemsApi(days = 7): Promise<ItemRefreshResult | null> {
  const raw = await requestClient.post<Record<string, unknown> | null>('/ai/quality/items/refresh', { days });
  if (!raw) return null;
  return {
    windowDays: toNumber(raw.windowDays) || days,
    scope: toText(raw.scope) || 'rules',
    created: toNumber(raw.created),
    refreshed: toNumber(raw.refreshed),
    skipped: toNumber(raw.skipped),
    clusters: toNumber(raw.clusters),
    // 计数是字符串（Long 序列化）；null 表示后端没取到，不能补 0
    pendingAfter: toNumberOrNull(raw.pendingAfter),
    candidatesAfter: toNumberOrNull(raw.candidatesAfter),
  };
}

/** 立即回写效果：幂等，可重跑 */
export async function applyItemEffectsApi(): Promise<ItemEffectsResult | null> {
  const raw = await requestClient.post<Record<string, unknown> | null>('/ai/quality/items/effects');
  if (!raw) return null;
  return {
    checked: toNumber(raw.checked),
    effective: toNumber(raw.effective),
    noEffect: toNumber(raw.noEffect),
    worse: toNumber(raw.worse),
    pending: toNumber(raw.pending),
    retired: toNumber(raw.retired),
  };
}
