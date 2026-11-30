import { requestClient } from '@/api/request';

/**
 * 规则台账（`/api/ai/quality/lessons/**`）。
 *
 * 机器从失败里挖出来的约束，可以预览「模型会读到什么」、启用、退役。
 * 全部需要 `ai:eval:manage`。
 *
 * ⚠️ `stats.counts` 的值是**字符串**（Long 序列化），与同响应里 `verdicts` 的数字不一致，
 * 这里统一转成 number。
 */

/** 约束类别：决定它约束什么 */
export type LessonKind =
  | 'PROP_TYPE'
  | 'UNKNOWN_PROP'
  | 'UNKNOWN_DICT'
  | 'CHILD_TYPE'
  | 'SCHEMA_SHAPE'
  | 'ELEMENT_ID'
  | 'DATA_BINDING'
  | 'REQUIREMENT'
  | 'EVAL_CHECK'
  | 'ACTION';

/** mechanical = 从语法错误自动得出，可自动启用；judgment = 需要人判断 */
export type LessonTier = 'mechanical' | 'judgment';

export type LessonStatus = 'draft' | 'active' | 'retired' | 'graduated';

export type LessonVerdict = 'pending' | 'effective' | 'no_effect' | 'worse' | 'unknown';

/** 注入层：生成 / 规划 / ReAct 决策 */
export type LessonLayer = 'act' | 'plan' | 'reason';

export interface LessonEvidence {
  /** 证据出现次数 */
  count: number;
  runId: string;
  /** 触发这条规则的检查项名，如 `hasDataSource` */
  check: string;
  /** 样例，形如「P2-G03 · hasDataSource」 */
  samples: string[];
}

export interface Lesson {
  id: string;
  dedupKey: string;
  kind: LessonKind;
  tier: LessonTier;
  status: LessonStatus;
  /** 单行约束正文，≤120 字 */
  text: string;
  targetCodes: string[];
  component: string | null;
  propPath: string | null;
  whenKeywords: string[];
  /** 这条规则适用于哪些场景（`page_generate` / `page_modify` …） */
  appliesTo: string[];
  evidence: LessonEvidence | null;
  evidenceCount: number;
  evidenceDays: number;
  /** 已注入次数：它决定效果能不能判（需 ≥30） */
  injectionCount: number;
  lastInjectedAt: string | null;
  baselineRate: number | null;
  effectRate: number | null;
  effectSamples: number;
  /** 直接显示成 `+8.2pt` / `-3.1pt`，不要让用户自己减两个数 */
  effectDelta: number | null;
  verdict: LessonVerdict;
  verdictAt: string | null;
  decidedBy: string;
  createdAt: string | null;
  activatedAt: string | null;
  retiredAt: string | null;
  retiredReason: string | null;
  version: number;
}

export interface LessonStats {
  counts: Record<LessonStatus, number>;
  verdicts: Record<LessonVerdict, number>;
  /** `false` = 配置里关了注入，页头要提示 */
  enabled: boolean;
}

export interface LessonListQuery {
  status?: LessonStatus | '';
  kind?: LessonKind | '';
}

export interface LessonPreview {
  layer: LessonLayer;
  scene: string;
  /** 每层最多注入几条 */
  maxLessons: number;
  count: number;
  /** 注入文本总字数 */
  chars: number;
  lessons: Array<{
    id: string;
    kind: LessonKind;
    tier: LessonTier;
    text: string;
    targetCodes: string[];
    injectionCount: number;
  }>;
}

const LESSON_KINDS: LessonKind[] = [
  'PROP_TYPE',
  'UNKNOWN_PROP',
  'UNKNOWN_DICT',
  'CHILD_TYPE',
  'SCHEMA_SHAPE',
  'ELEMENT_ID',
  'DATA_BINDING',
  'REQUIREMENT',
  'EVAL_CHECK',
  'ACTION',
];
const LESSON_TIERS: LessonTier[] = ['mechanical', 'judgment'];
const LESSON_STATUSES: LessonStatus[] = ['draft', 'active', 'retired', 'graduated'];
const LESSON_VERDICTS: LessonVerdict[] = ['pending', 'effective', 'no_effect', 'worse', 'unknown'];
const LESSON_LAYERS: LessonLayer[] = ['act', 'plan', 'reason'];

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

function toEvidence(raw: unknown): LessonEvidence | null {
  if (!raw || typeof raw !== 'object') return null;
  const source = raw as Record<string, unknown>;
  return {
    count: toNumber(source.count),
    runId: toText(source.runId),
    check: toText(source.check),
    samples: toTextArray(source.samples),
  };
}

export function toLesson(raw: unknown): Lesson | null {
  if (!raw || typeof raw !== 'object') return null;
  const source = raw as Record<string, unknown>;
  const id = toText(source.id);
  if (!id) return null;
  return {
    id,
    dedupKey: toText(source.dedupKey),
    kind: toEnum(source.kind, LESSON_KINDS, 'REQUIREMENT'),
    tier: toEnum(source.tier, LESSON_TIERS, 'judgment'),
    status: toEnum(source.status, LESSON_STATUSES, 'draft'),
    text: toText(source.text),
    targetCodes: toTextArray(source.targetCodes),
    component: toText(source.component) || null,
    propPath: toText(source.propPath) || null,
    whenKeywords: toTextArray(source.whenKeywords),
    appliesTo: toTextArray(source.appliesTo),
    evidence: toEvidence(source.evidence),
    evidenceCount: toNumber(source.evidenceCount),
    evidenceDays: toNumber(source.evidenceDays),
    injectionCount: toNumber(source.injectionCount),
    lastInjectedAt: toText(source.lastInjectedAt) || null,
    baselineRate: toNumberOrNull(source.baselineRate),
    effectRate: toNumberOrNull(source.effectRate),
    effectSamples: toNumber(source.effectSamples),
    effectDelta: toNumberOrNull(source.effectDelta),
    verdict: toEnum(source.verdict, LESSON_VERDICTS, 'unknown'),
    verdictAt: toText(source.verdictAt) || null,
    decidedBy: toText(source.decidedBy),
    createdAt: toText(source.createdAt) || null,
    activatedAt: toText(source.activatedAt) || null,
    retiredAt: toText(source.retiredAt) || null,
    retiredReason: toText(source.retiredReason) || null,
    version: toNumber(source.version),
  };
}

export async function listLessonsApi(query: LessonListQuery = {}): Promise<{ list: Lesson[]; total: number }> {
  const raw =
    (await requestClient.get<Record<string, unknown> | null>('/ai/quality/lessons', {
      params: {
        ...(query.status ? { status: query.status } : {}),
        ...(query.kind ? { kind: query.kind } : {}),
      },
    })) ?? {};
  const list = Array.isArray(raw.list) ? raw.list : [];
  return {
    list: list.map((item) => toLesson(item)).filter((item): item is Lesson => item !== null),
    total: toNumber(raw.total),
  };
}

export async function getLessonStatsApi(): Promise<LessonStats> {
  const raw = (await requestClient.get<Record<string, unknown> | null>('/ai/quality/lessons/stats')) ?? {};
  // counts 是字符串、verdicts 是数字：都过一遍 toCountMap
  const counts = (raw.counts ?? {}) as Record<string, unknown>;
  const verdicts = (raw.verdicts ?? {}) as Record<string, unknown>;
  const countOf = (key: string) => toNumber(counts[key]);
  const verdictOf = (key: string) => toNumber(verdicts[key]);
  return {
    counts: {
      draft: countOf('draft'),
      active: countOf('active'),
      retired: countOf('retired'),
      graduated: countOf('graduated'),
    },
    verdicts: {
      pending: verdictOf('pending'),
      effective: verdictOf('effective'),
      no_effect: verdictOf('no_effect'),
      worse: verdictOf('worse'),
      unknown: verdictOf('unknown'),
    },
    enabled: raw.enabled !== false,
  };
}

/**
 * 预览：这一层、这个场景下模型会读到哪些规则。
 *
 * **不写库、不计数**，可以随便点。这是唯一能让人在上线前看到注入内容的入口。
 */
export async function previewLessonsApi(payload: {
  layer: LessonLayer;
  scene: string;
  message: string;
}): Promise<LessonPreview | null> {
  const raw = await requestClient.post<Record<string, unknown> | null>('/ai/quality/lessons/preview', payload);
  if (!raw) return null;
  const lessons = Array.isArray(raw.lessons) ? raw.lessons : [];
  return {
    layer: toEnum(raw.layer, LESSON_LAYERS, payload.layer),
    scene: toText(raw.scene),
    maxLessons: toNumber(raw.maxLessons),
    count: toNumber(raw.count),
    chars: toNumber(raw.chars),
    lessons: lessons.map((item) => {
      const entry = (item ?? {}) as Record<string, unknown>;
      return {
        id: toText(entry.id),
        kind: toEnum(entry.kind, LESSON_KINDS, 'REQUIREMENT'),
        tier: toEnum(entry.tier, LESSON_TIERS, 'judgment'),
        text: toText(entry.text),
        targetCodes: toTextArray(entry.targetCodes),
        injectionCount: toNumber(entry.injectionCount),
      };
    }),
  };
}

export type LessonDecideAction = 'activate' | 'retire' | 'graduate';

/** 裁决；`text` 可选，用于顺便修正正文（正文不可读时后端返回 1001） */
export async function decideLessonApi(payload: {
  id: string;
  action: LessonDecideAction;
  text?: string;
}): Promise<{ id: string; status: LessonStatus; text: string } | null> {
  const raw = await requestClient.post<Record<string, unknown> | null>('/ai/quality/lessons/decide', payload);
  if (!raw) return null;
  return {
    id: toText(raw.id),
    status: toEnum(raw.status, LESSON_STATUSES, 'draft'),
    text: toText(raw.text),
  };
}

/** 立刻挖取一次（有每日定时任务，这个按钮只是不等） */
export async function refreshLessonsApi(
  days = 7,
): Promise<{ created: number; refreshed: number; skipped: number } | null> {
  const raw = await requestClient.post<Record<string, unknown> | null>('/ai/quality/lessons/refresh', { days });
  if (!raw) return null;
  return {
    created: toNumber(raw.created),
    refreshed: toNumber(raw.refreshed),
    skipped: toNumber(raw.skipped),
  };
}
