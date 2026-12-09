import { requestClient } from '@/api/request';

/**
 * 候选（`/api/ai/eval/candidates/**`）。
 *
 * **归评测域**：候选的产物是「题」，消费方是判分器 —— 和自成长挖的「规则」（注入 prompt）
 * 是两份不同的产物，虽然共用同一份原料（协作样本）。
 *
 * 候选 = 从真实协作样本里派生出来的**考题**：同一份 (需求原文, AI 初稿, 最终版) 里
 * 把「人改了什么」转成断言。人确认后才冻结进题库版本 —— 所以这里做的不是「改生成行为」，
 * 而是「造参照系」。
 *
 * 契约要点：
 * 1. `needsConfirm` 是**数量类**断言（观测到 ≠ 要求），收进题库前必须人看一眼；
 * 2. `gaps` 是「派生没做成」的部分，**必须展示**，否则人会以为漏了；
 * 3. 接受失败时后端**不会**把候选标成 accepted（写题库失败要能重试）。
 */

export type CandidateStatus = 'observed' | 'candidate' | 'accepted' | 'rejected';

export const CANDIDATE_STATUSES: CandidateStatus[] = ['observed', 'candidate', 'accepted', 'rejected'];

/** 派生断言：键随候选而变，值可能是数组、数字或布尔 */
export type CandidateExpect = Record<string, unknown>;

export interface Candidate {
  id: string;
  /** 需求原文（题面）；没有它无法成为考题 */
  prompt: string;
  /** 改动摘要，如「人删掉了 Pagination；人补上了 DataCard」 */
  diffSummary: string;
  expect: CandidateExpect;
  /** 每条断言的 why，键与 `expect` 对齐 */
  expectNotes: Record<string, string>;
  /** 需人确认的键（数量类：观测到 ≠ 要求） */
  needsConfirm: string[];
  /** 派生没做成的部分及原因 */
  gaps: string[];
  aiTypes: string[];
  finalTypes: string[];
  /** 改动规模：越大越值得看，列表按它降序 */
  magnitude: number;
  status: CandidateStatus;
  /** 派生来源样本 / 题目（可空） */
  sampleId: string | null;
  /**
   * 这条候选属于哪个页面（判重键就是它：一个页面最多一道题）。
   * 可能为 null（早期候选 / 样本已被清理）—— 做「页面 ↔ 题目」交集时必须跳过 null，
   * 否则会跟所有空值页面误匹配。
   */
  pageId: string | null;
  caseId: string | null;
  name: string;
  category: string;
  createdAt: string | null;
  decidedAt: string | null;
  rejectReason: string | null;
}

export interface CandidateGenerateResult {
  windowDays: number;
  scanned: number;
  created: number;
  skippedDuplicate: number;
  skippedNoPrompt: number;
  skippedEval: number;
  skippedBadPairing: number;
}

export interface CandidateAcceptPayload {
  name: string;
  category: string;
  /** 收进哪一版题库；留空 = 当前生效版。攒下一版时用它，避免把空版本设成生效 */
  setVersion?: string;
  /** 删掉不认可的断言 */
  removeKeys?: string[];
  /** 或改成自己认为对的值 */
  expect?: CandidateExpect;
  expectNotes?: Record<string, string>;
}

const toText = (value: unknown): string => (typeof value === 'string' ? value : value == null ? '' : String(value));
const toNumber = (value: unknown): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};
/** null / 缺字段保持 null：「没给」与「0 条」不能混 */
const toNumberOrNull = (value: unknown): number | null => {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};
const toTextArray = (value: unknown): string[] =>
  Array.isArray(value) ? value.map((item) => toText(item)).filter(Boolean) : [];
const toRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
const toTextRecord = (value: unknown): Record<string, string> => {
  const source = toRecord(value);
  const result: Record<string, string> = {};
  Object.entries(source).forEach(([key, item]) => {
    const text = toText(item);
    if (text) result[key] = text;
  });
  return result;
};

function toStatus(value: unknown): CandidateStatus {
  const text = toText(value);
  return (CANDIDATE_STATUSES as string[]).includes(text) ? (text as CandidateStatus) : 'candidate';
}

export function toCandidate(raw: unknown): Candidate | null {
  if (!raw || typeof raw !== 'object') return null;
  const source = raw as Record<string, unknown>;
  const id = toText(source.id);
  if (!id) return null;
  return {
    id,
    prompt: toText(source.prompt),
    diffSummary: toText(source.diffSummary),
    expect: toRecord(source.expect),
    expectNotes: toTextRecord(source.expectNotes),
    needsConfirm: toTextArray(source.needsConfirm),
    gaps: toTextArray(source.gaps),
    aiTypes: toTextArray(source.aiTypes),
    finalTypes: toTextArray(source.finalTypes),
    magnitude: toNumber(source.magnitude),
    status: toStatus(source.status),
    sampleId: toText(source.sampleId) || null,
    pageId: toText(source.pageId) || null,
    caseId: toText(source.caseId) || null,
    name: toText(source.name),
    category: toText(source.category),
    createdAt: toText(source.createdAt) || null,
    decidedAt: toText(source.decidedAt) || null,
    rejectReason: toText(source.rejectReason) || null,
  };
}

export async function listCandidatesApi(
  status: CandidateStatus | '' = 'candidate',
): Promise<{ list: Candidate[]; total: number }> {
  const raw =
    (await requestClient.get<Record<string, unknown> | null>('/ai/eval/candidates', {
      params: status ? { status } : {},
    })) ?? {};
  const list = Array.isArray(raw.list) ? raw.list : [];
  return {
    list: list.map((item) => toCandidate(item)).filter((item): item is Candidate => item !== null),
    total: toNumber(raw.total),
  };
}

/** 生成候选：幂等，可重跑；`requireEdited` 只要人真的改过的样本 */
export async function generateCandidatesApi(
  payload: { days?: number; limit?: number; requireEdited?: boolean } = {},
): Promise<CandidateGenerateResult | null> {
  const raw = await requestClient.post<Record<string, unknown> | null>('/ai/eval/candidates/generate', {
    days: payload.days ?? 30,
    limit: payload.limit ?? 20,
    requireEdited: payload.requireEdited ?? true,
  });
  if (!raw) return null;
  return {
    windowDays: toNumber(raw.windowDays) || (payload.days ?? 30),
    scanned: toNumber(raw.scanned),
    created: toNumber(raw.created),
    skippedDuplicate: toNumber(raw.skippedDuplicate),
    skippedNoPrompt: toNumber(raw.skippedNoPrompt),
    skippedEval: toNumber(raw.skippedEval),
    skippedBadPairing: toNumber(raw.skippedBadPairing),
  };
}

/**
 * 接受候选：写进当前生效题库版本。
 *
 * 失败语义按错误码分开处理（调用方据此给不同提示）：
 * `1200` = 没有生效题库 / 候选已处理过；`5000` = 写题库失败（候选**保持未处理**，可重试）。
 */
export async function acceptCandidateApi(id: string, payload: CandidateAcceptPayload): Promise<Candidate | null> {
  const raw = await requestClient.post<Record<string, unknown> | null>(
    `/ai/eval/candidates/${encodeURIComponent(id)}/accept`,
    {
      name: payload.name,
      category: payload.category,
      ...(payload.setVersion ? { setVersion: payload.setVersion } : {}),
      ...(payload.removeKeys?.length ? { removeKeys: payload.removeKeys } : {}),
      ...(payload.expect && Object.keys(payload.expect).length ? { expect: payload.expect } : {}),
      ...(payload.expectNotes && Object.keys(payload.expectNotes).length ? { expectNotes: payload.expectNotes } : {}),
    },
  );
  return toCandidate(raw);
}

export interface CandidateResetResult {
  /** true = 本次真的解除了；false = 本来就没绑定（不是错误） */
  reset: boolean;
  status: string;
  caseId: string | null;
  previousCaseId: string | null;
  pageId: string | null;
  note: string;
}

/**
 * 手动解除候选与题库的绑定（锁死兜底）。
 *
 * 只在「题库里那道题已经没了、候选却还是 accepted」时才能成功 ——
 * 题还在时后端会拒绝（否则同一页面就会收进第二道题），查不到题库也拒绝。
 * 错误码：`1200` 题还在 / 查不到；`1001` 候选不存在。
 */
export async function resetCandidateCaseApi(id: string): Promise<CandidateResetResult | null> {
  const raw = await requestClient.post<Record<string, unknown> | null>(
    `/ai/eval/candidates/${encodeURIComponent(id)}/reset`,
  );
  if (!raw) return null;
  return {
    reset: raw.reset === true,
    status: toText(raw.status),
    caseId: toText(raw.caseId) || null,
    previousCaseId: toText(raw.previousCaseId) || null,
    pageId: toText(raw.pageId) || null,
    note: toText(raw.note),
  };
}

/** 拒绝候选：记原因是为了事后回答「为什么这条没进题库」，同一条被拒后不会再冒出来 */
export async function rejectCandidateApi(id: string, reason: string): Promise<Candidate | null> {
  const raw = await requestClient.post<Record<string, unknown> | null>(
    `/ai/eval/candidates/${encodeURIComponent(id)}/reject`,
    { reason },
  );
  return toCandidate(raw);
}

export interface SampleStats {
  total: number;
  user: number;
  eval: number;
  manual: number;
  status: Record<CandidateStatus, number>;
  /** 有 AI 初稿的样本数：只有它才能派生「人删了什么」 */
  withAiDraft: number;
}

/** 样本统计：候选为空时，用它回答「为什么一条都没有」 */
export async function getSampleStatsApi(): Promise<SampleStats | null> {
  const raw = await requestClient.get<Record<string, unknown> | null>('/ai/quality/samples/stats');
  if (!raw) return null;
  const status = toRecord(raw.status);
  return {
    total: toNumber(raw.total),
    user: toNumber(raw.user),
    eval: toNumber(raw.eval),
    manual: toNumber(raw.manual),
    withAiDraft: toNumber(raw.withAiDraft),
    status: {
      observed: toNumber(status.observed),
      candidate: toNumber(status.candidate),
      accepted: toNumber(status.accepted),
      rejected: toNumber(status.rejected),
    },
  };
}

/**
 * 手搭页面登记为考题：没有 AI 初稿也能当正向考题，但要人补一句需求原文。
 *
 * 现在**登记即派生候选**，响应里直接带回题面与断言 —— 所以登记完要能当场给用户看到
 * 「派生出了什么」，否则表现就是「什么都没出现」。
 */
export async function registerManualSampleApi(payload: {
  pageId: string;
  prompt: string;
  moduleId?: string;
}): Promise<ManualSampleResult | null> {
  const raw = await requestClient.post<Record<string, unknown> | null>('/ai/quality/samples/manual', {
    pageId: payload.pageId,
    prompt: payload.prompt,
    ...(payload.moduleId ? { moduleId: payload.moduleId } : {}),
  });
  if (!raw) return null;
  return {
    captured: raw.captured === true,
    sampleId: toText(raw.sampleId) || toText(raw.id) || null,
    source: toText(raw.source) || 'manual',
    candidateId: toText(raw.candidateId) || null,
    expect: toRecord(raw.expect),
    expectNotes: toTextRecord(raw.expectNotes),
    gaps: toTextArray(raw.gaps),
    note: toText(raw.note) || null,
    // 登记后候选库里一共几条待审：不用去评测页找也知道数字涨了
    pendingCandidates: toNumberOrNull(raw.pendingCandidates),
  };
}

export interface ManualSampleResult {
  captured: boolean;
  sampleId: string | null;
  source: string;
  /** 登记即派生的候选 id；null = 没派生成功 */
  candidateId: string | null;
  expect: Record<string, unknown>;
  expectNotes: Record<string, string>;
  gaps: string[];
  note: string | null;
  /** 登记后待审候选总数；null = 后端没给 */
  pendingCandidates: number | null;
}

/** 协作样本（原料）：`hasAiDraft` 是判断「样本池有没有料」的唯一判据 */
export interface GenSample {
  id: string;
  pageId: string;
  messageId: string | null;
  traceId: string | null;
  scene: string;
  prompt: string;
  source: string;
  status: string;
  adoption: string | null;
  published: boolean;
  magnitude: number;
  diffSummary: string;
  /** 有 AI 初稿才能派生 forbiddenTypes */
  hasAiDraft: boolean;
  pairingOk: boolean;
  pairingNote: string | null;
  aiElementCount: number;
  finalElementCount: number;
  candidateId: string | null;
  createdAt: string | null;
}

export async function listSamplesApi(
  query: { source?: string; status?: string; limit?: number } = {},
): Promise<{ list: GenSample[]; total: number }> {
  const raw =
    (await requestClient.get<Record<string, unknown> | null>('/ai/quality/samples/list', {
      params: {
        ...(query.source ? { source: query.source } : {}),
        ...(query.status ? { status: query.status } : {}),
        limit: query.limit ?? 50,
      },
    })) ?? {};
  const list = Array.isArray(raw.list) ? raw.list : [];
  return {
    total: toNumber(raw.total),
    list: list.map((item) => {
      const entry = (item ?? {}) as Record<string, unknown>;
      return {
        id: toText(entry.id),
        pageId: toText(entry.pageId),
        messageId: toText(entry.messageId) || null,
        traceId: toText(entry.traceId) || null,
        scene: toText(entry.scene),
        prompt: toText(entry.prompt),
        source: toText(entry.source),
        status: toText(entry.status),
        adoption: toText(entry.adoption) || null,
        published: entry.published === true,
        magnitude: toNumber(entry.magnitude),
        diffSummary: toText(entry.diffSummary),
        hasAiDraft: entry.hasAiDraft === true,
        pairingOk: entry.pairingOk === true,
        pairingNote: toText(entry.pairingNote) || null,
        aiElementCount: toNumber(entry.aiElementCount),
        finalElementCount: toNumber(entry.finalElementCount),
        candidateId: toText(entry.candidateId) || null,
        createdAt: toText(entry.createdAt) || null,
      };
    }),
  };
}
