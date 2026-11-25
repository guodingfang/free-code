import type { DriftStatus as DriftStatusVO } from '@free-code/types';
import { requestClient } from '@/api/request';

/**
 * AI 生成质量 / 漂移看板；baseURL 已是 `VITE_BASE_URL`，路径不要再带 `/api`。
 * 四个接口都只读；`latest` / `detail` 在没有数据时返回 `data: null`。
 */
export namespace AiEvalApi {
  export interface DriftCaseSummary {
    caseId: string;
    driftScore: number;
    breaking: number;
    effectiveBreaking: number;
    allowedBreaking: boolean;
    warnings: number;
    stable: boolean;
    passed: boolean;
  }

  export interface DriftRunSummary {
    runId: string;
    /** 只读磁盘的旧 run 可能没有生成时间 */
    generatedAt: string | null;
    /** 数据来源：mongo（已发布入库）/ files（只读磁盘） */
    source?: string;
    /** true = 这次评测没跑漂移（首次无基线 / --drift=false），此时 stable/breaking/avgDriftScore 恒为 0 */
    driftMissing?: boolean;
    schemaPassed: number;
    schemaTotal: number;
    schemaRate: number;
    applyPassed: number;
    applyTotal: number;
    applyRate: number;
    gatePassed: boolean;
    stable: number;
    breaking: number;
    knownBreaking: number;
    warningCases: number;
    /** 本次跑的用例总数（含没参与漂移比较的） */
    totalCases: number;
    /**
     * 参与漂移比较的用例数。
     * `stable` / `breaking` 只覆盖这些用例，所以「稳定 N / 分母」的**分母必须是它**，
     * 用 `totalCases` 会把比例稀释成看起来很差。老库数据没有该字段，回退 `totalCases`。
     */
    driftCases?: number | null;
    avgDriftScore: number;
  }

  export interface DriftRunLatest extends DriftRunSummary {
    cases: DriftCaseSummary[];
  }

  export interface DriftTrendPoint {
    runId: string;
    generatedAt: string | null;
    schemaRate: number;
    applyRate: number;
    stable: number;
    breaking: number;
    avgDriftScore: number;
    /** 应用烟测的用例数：`0` = 没跑烟测（不是「跑了全失败」） */
    applyTotal?: number | null;
    totalCases?: number | null;
    /** 参与漂移比较的用例数 */
    driftCases?: number | null;
  }

  /**
   * 评测产物目录状态：`hint` 非空就是「还没有 run」的中文原因，直接拿来当空状态说明。
   * `runCommand` 由后端下发（脚本路径会变，前端不要硬编码）。
   */
  export type DriftStatus = DriftStatusVO & { runCommand?: string | null };

  /** 评测告警：enabled:false / configured:false 是默认状态，不是配置异常 */
  export interface EvalAlertConfig {
    enabled: boolean;
    configured: boolean;
  }

  export interface DriftChange {
    kind: string;
    detail: string;
    severity: string;
  }

  export interface DriftCaseDetail {
    runId: string;
    caseId: string;
    driftScore: number;
    stable: boolean;
    breaking: DriftChange[];
    warnings: DriftChange[];
    info: DriftChange[];
  }
}

/**
 * 看板接口必须有超时：任一请求挂起会让整页永远停在「正在同步」，
 * 用户既看不到数据也看不到失败，只能刷新页面。
 */
const DRIFT_TIMEOUT = 20_000;

const emptyStatus = (): AiEvalApi.DriftStatus => ({
  root: '',
  exists: false,
  readable: false,
  source: 'none',
  runCount: 0,
  mongoRunCount: 0,
  diskRunCount: 0,
  ignoredCount: 0,
  latestRunId: null,
  latestGeneratedAt: null,
  hint: null,
  runCommand: null,
});

export async function getDriftStatusApi(): Promise<AiEvalApi.DriftStatus> {
  const data = await requestClient.get<AiEvalApi.DriftStatus | null>('/ai/eval/drift/status', {
    timeout: DRIFT_TIMEOUT,
  });
  const status = data ? { ...emptyStatus(), ...data } : emptyStatus();
  // 旧版后端没有 source / 两个 count：显式兜底，别让 undefined 覆盖掉默认值
  return {
    ...status,
    source: status.source || 'none',
    mongoRunCount: Number(status.mongoRunCount) || 0,
    diskRunCount: Number(status.diskRunCount) || 0,
  };
}

export async function getEvalAlertConfigApi(): Promise<AiEvalApi.EvalAlertConfig> {
  const data = await requestClient.get<Partial<AiEvalApi.EvalAlertConfig> | null>('/ai/eval/alert/config', {
    timeout: DRIFT_TIMEOUT,
  });
  return { enabled: Boolean(data?.enabled), configured: Boolean(data?.configured) };
}

export async function getDriftLatestApi(): Promise<AiEvalApi.DriftRunLatest | null> {
  const data = await requestClient.get<AiEvalApi.DriftRunLatest | null>('/ai/eval/drift/latest', {
    timeout: DRIFT_TIMEOUT,
  });
  if (!data) return null;
  // 入库的 run 可能没有 cases（没存明细 / 未跑漂移）：渲染层直接读 .length 会崩整页
  return { ...data, cases: Array.isArray(data.cases) ? data.cases : [] };
}

/** 基线列表：按 generatedAt 倒序，只带汇总；`limit` 后端上限 100 */
export async function getDriftRunsApi(limit = 20): Promise<AiEvalApi.DriftRunSummary[]> {
  const data = await requestClient.get<AiEvalApi.DriftRunSummary[] | null>('/ai/eval/drift/runs', {
    params: { limit },
  });
  return Array.isArray(data) ? data : [];
}

/** 趋势：按 runId 正序，可直接按返回顺序画线 */
export async function getDriftTrendApi(limit = 20): Promise<AiEvalApi.DriftTrendPoint[]> {
  const data = await requestClient.get<AiEvalApi.DriftTrendPoint[] | null>('/ai/eval/drift/trend', {
    params: { limit },
    timeout: DRIFT_TIMEOUT,
  });
  return Array.isArray(data) ? data : [];
}

export async function getDriftDetailApi(runId: string, caseId: string): Promise<AiEvalApi.DriftCaseDetail | null> {
  const data = await requestClient.get<AiEvalApi.DriftCaseDetail | null>('/ai/eval/drift/detail', {
    params: { runId, caseId },
  });
  return data ?? null;
}

/* ───────────────────── 评测用例集（`/ai/eval/cases/*`） ───────────────────── */

/**
 * 用例集是「评测在测什么」的唯一答案：基线里的稳定/破坏性结论只有在知道用例集时才有意义。
 * `expect` 的字段随用例而变，全部可选；缺省一律归一成空数组，展示层不用判 undefined。
 */
export namespace AiEvalApi {
  export interface EvalCaseRequiredApi {
    urlContains: string;
  }

  export interface EvalCaseExpect {
    requiredTypes: string[];
    forbiddenTypes: string[];
    requiredApis: EvalCaseRequiredApi[];
    requiredDataSources: string[];
    requiredDicts: string[];
    requiredVariables: string[];
    requiredMetrics: string[];
    requiredFields: string[];
    requiredSeriesTypes: string[];
    forbiddenSeriesTypes: string[];
    minDataCards?: number;
    maxDataCards?: number;
    minSelectOptions?: number;
    maxChartGrids?: number;
    maxErrors?: number;
    maxWarnings?: number;
    mustApply?: boolean;
    mustValidate?: boolean;
  }

  export interface EvalCaseSample {
    id: string;
    name: string;
    category: string;
    scene: string;
    moduleId: string;
    prompt: string;
    expect: EvalCaseExpect;
  }

  /** 版本列表项：只有汇总，不含 samples */
  export interface EvalCaseSetSummary {
    version: string;
    sampleCount: number;
    active: boolean;
    importedBy: string;
    createdAt: string;
    updatedAt: string;
  }

  /** 详情 / 生效版本：含完整 samples 与两份说明 */
  export interface EvalCaseSet {
    version: string;
    purpose: string;
    active: boolean;
    sampleCount: number;
    importedBy: string;
    updatedAt: string;
    /** 评测运行环境：模块、基础页面、前端地址 */
    environment: Record<string, string>;
    /** 判定口径：schema / structure / bindings / chart 各自怎么算过 */
    judging: Record<string, string>;
    /** 已知缺口：解释「为什么某些失败不算 bug」，必须展示 */
    knownGaps: string[];
    samples: EvalCaseSample[];
  }
}

const toText = (value: unknown): string => (typeof value === 'string' ? value : value == null ? '' : String(value));
const toTextArray = (value: unknown): string[] =>
  Array.isArray(value) ? value.map((item) => toText(item)).filter(Boolean) : [];
const toNumber = (value: unknown): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

function toCaseExpect(raw: Record<string, unknown> | null | undefined): AiEvalApi.EvalCaseExpect {
  const source = raw ?? {};
  const apis = Array.isArray(source.requiredApis) ? source.requiredApis : [];
  return {
    requiredTypes: toTextArray(source.requiredTypes),
    forbiddenTypes: toTextArray(source.forbiddenTypes),
    requiredApis: apis
      .map((item) => ({ urlContains: toText((item as Record<string, unknown>)?.urlContains) }))
      .filter((item) => item.urlContains),
    requiredDataSources: toTextArray(source.requiredDataSources),
    requiredDicts: toTextArray(source.requiredDicts),
    requiredVariables: toTextArray(source.requiredVariables),
    requiredMetrics: toTextArray(source.requiredMetrics),
    requiredFields: toTextArray(source.requiredFields),
    requiredSeriesTypes: toTextArray(source.requiredSeriesTypes),
    forbiddenSeriesTypes: toTextArray(source.forbiddenSeriesTypes),
    ...(source.minDataCards === undefined ? {} : { minDataCards: toNumber(source.minDataCards) }),
    ...(source.maxDataCards === undefined ? {} : { maxDataCards: toNumber(source.maxDataCards) }),
    ...(source.minSelectOptions === undefined ? {} : { minSelectOptions: toNumber(source.minSelectOptions) }),
    ...(source.maxChartGrids === undefined ? {} : { maxChartGrids: toNumber(source.maxChartGrids) }),
    ...(source.maxErrors === undefined ? {} : { maxErrors: toNumber(source.maxErrors) }),
    ...(source.maxWarnings === undefined ? {} : { maxWarnings: toNumber(source.maxWarnings) }),
    ...(typeof source.mustApply === 'boolean' ? { mustApply: source.mustApply } : {}),
    ...(typeof source.mustValidate === 'boolean' ? { mustValidate: source.mustValidate } : {}),
  };
}

function toCaseSample(raw: Record<string, unknown>): AiEvalApi.EvalCaseSample {
  return {
    id: toText(raw.id),
    name: toText(raw.name),
    category: toText(raw.category),
    scene: toText(raw.scene),
    moduleId: toText(raw.moduleId),
    prompt: toText(raw.prompt),
    expect: toCaseExpect(raw.expect as Record<string, unknown> | undefined),
  };
}

function toCaseSet(raw: Record<string, unknown> | null | undefined): AiEvalApi.EvalCaseSet | null {
  if (!raw) return null;
  const samples = Array.isArray(raw.samples) ? raw.samples : [];
  const knownGaps = Array.isArray(raw.knownGaps) ? raw.knownGaps : [];
  return {
    version: toText(raw.version),
    purpose: toText(raw.purpose),
    active: raw.active === true,
    // 详情接口不返回 sampleCount，用 samples 长度兜底
    sampleCount: toNumber(raw.sampleCount) || samples.length,
    importedBy: toText(raw.importedBy),
    updatedAt: toText(raw.updatedAt),
    environment: (raw.environment as Record<string, string>) ?? {},
    judging: (raw.judging as Record<string, string>) ?? {},
    knownGaps: toTextArray(knownGaps),
    samples: samples.map((item) => toCaseSample((item ?? {}) as Record<string, unknown>)),
  };
}

/** 当前生效的用例集（含完整 samples） */
export async function getActiveCaseSetApi(): Promise<AiEvalApi.EvalCaseSet | null> {
  const data = await requestClient.get<Record<string, unknown> | null>('/ai/eval/cases/active', {
    timeout: DRIFT_TIMEOUT,
  });
  return toCaseSet(data);
}

/** 历史版本列表，按更新时间倒序 */
export async function listCaseSetsApi(): Promise<AiEvalApi.EvalCaseSetSummary[]> {
  const data = await requestClient.get<Record<string, unknown> | null>('/ai/eval/cases/list', {
    timeout: DRIFT_TIMEOUT,
  });
  const list = Array.isArray(data?.list) ? (data?.list as Record<string, unknown>[]) : [];
  return list.map((item) => ({
    version: toText(item.version),
    sampleCount: toNumber(item.sampleCount),
    active: item.active === true,
    importedBy: toText(item.importedBy),
    createdAt: toText(item.createdAt),
    updatedAt: toText(item.updatedAt),
  }));
}

export async function getCaseSetApi(version: string): Promise<AiEvalApi.EvalCaseSet | null> {
  const data = await requestClient.get<Record<string, unknown> | null>('/ai/eval/cases/detail', {
    params: { version },
    timeout: DRIFT_TIMEOUT,
  });
  return toCaseSet(data);
}

/**
 * 切换生效版本。会改变后续所有评测与生成注入的用例基线，
 * 调用方必须二次确认。
 */
export async function activateCaseSetApi(version: string): Promise<void> {
  await requestClient.post('/ai/eval/cases/activate', { version });
}

/* ───────────────────── 跑评测（任务制） ───────────────────── */

export type EvalTaskStatus = 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled';
export type EvalTaskStage = 'queued' | 'generate' | 'drift' | 'apply' | 'publish' | 'done';
/**
 * struct = 生成 + 结构校验 + 能力规则 + 漂移；
 * full = 再加浏览器烟测（需要 Chrome）；
 * ab = 变体两臂对比（基线臂不注入 / 候选臂注入），必须带 variantId 且用例 ≥ 5。
 */
export type EvalRunMode = 'struct' | 'full' | 'ab';

const TASK_STATUSES: EvalTaskStatus[] = ['queued', 'running', 'succeeded', 'failed', 'cancelled'];
const TASK_STAGES: EvalTaskStage[] = ['queued', 'generate', 'drift', 'apply', 'publish', 'done'];

export interface EvalCostEstimate {
  generations: number;
  /** ⚠️ 后端返回字符串（如 "11"），这里已转成 number */
  minutes: number;
  /** 估算值（18_000 × 条数），误差按 ±50% 看，不要当精确数展示 */
  tokens: number;
  mode: EvalRunMode;
  needsBrowser: boolean;
}

export interface EvalTask {
  taskId: string;
  status: EvalTaskStatus;
  mode: EvalRunMode;
  total: number;
  done: number;
  /** 0–100 整数，直接绑进度条 */
  progress: number;
  stage: EvalTaskStage;
  runId: string | null;
  error: string | null;
  /** mode=ab 时是哪个变体 */
  variantId: string | null;
  /**
   * 当前正在跑哪一条（A/B 时形如 `基线:P2-G05` / `候选:P2-G05`）。
   * 没有它，长任务进度会长时间不动，用户会以为卡死。
   */
  currentCase: string | null;
  createdAt: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  /**
   * 该任务当前有 runner 持有租约且未过期。
   * `queued && false` = 没有 runner 领取（最常见的「点了没反应」，必须提示）；
   * `running && false` = runner 心跳断了，等待被接管。
   */
  runnerOnline: boolean;
}

function toTaskStatus(value: unknown): EvalTaskStatus {
  const text = toText(value);
  return (TASK_STATUSES as string[]).includes(text) ? (text as EvalTaskStatus) : 'queued';
}

function toTaskStage(value: unknown): EvalTaskStage {
  const text = toText(value);
  return (TASK_STAGES as string[]).includes(text) ? (text as EvalTaskStage) : 'queued';
}

function toRunMode(value: unknown): EvalRunMode {
  const text = toText(value);
  if (text === 'full' || text === 'ab') return text;
  return 'struct';
}

export function toEvalTask(raw: unknown): EvalTask | null {
  if (!raw || typeof raw !== 'object') return null;
  const source = raw as Record<string, unknown>;
  const taskId = toText(source.taskId);
  if (!taskId) return null;
  return {
    taskId,
    status: toTaskStatus(source.status),
    mode: toRunMode(source.mode),
    total: toNumber(source.total),
    done: toNumber(source.done),
    progress: toNumber(source.progress),
    stage: toTaskStage(source.stage),
    runId: toText(source.runId) || null,
    error: toText(source.error) || null,
    variantId: toText(source.variantId) || null,
    currentCase: toText(source.currentCase) || null,
    createdAt: toText(source.createdAt) || null,
    startedAt: toText(source.startedAt) || null,
    finishedAt: toText(source.finishedAt) || null,
    runnerOnline: source.runnerOnline === true,
  };
}

export async function getEvalCostEstimateApi(repeat = 1): Promise<EvalCostEstimate | null> {
  const raw = await requestClient.get<Record<string, unknown> | null>('/ai/eval/runs/estimate', {
    params: { repeat },
  });
  if (!raw) return null;
  return {
    generations: toNumber(raw.generations),
    minutes: toNumber(raw.minutes),
    tokens: toNumber(raw.tokens),
    mode: toRunMode(raw.mode),
    needsBrowser: raw.needsBrowser === true,
  };
}

export interface StartEvalRunPayload {
  mode: EvalRunMode;
  /** 空数组 = 全量用例集 */
  caseIds?: string[];
  repeat?: number;
  /** mode=ab 必填；缺了后端返回 1001 */
  variantId?: string;
}

export interface StartEvalRunResult {
  task: EvalTask | null;
  /** 幂等命中：10 分钟内同参数重复提交返回已有任务。**不是错误**，提示「已在运行中」即可 */
  reused: boolean;
}

export async function startEvalRunApi(payload: StartEvalRunPayload): Promise<StartEvalRunResult> {
  const raw = await requestClient.post<Record<string, unknown> | null>('/ai/eval/runs/start', {
    mode: payload.mode,
    caseIds: payload.caseIds ?? [],
    repeat: payload.repeat ?? 1,
    ...(payload.variantId ? { variantId: payload.variantId } : {}),
  });
  return { task: toEvalTask(raw), reused: raw?.reused === true };
}

export async function getEvalTaskApi(taskId: string): Promise<EvalTask | null> {
  const raw = await requestClient.get<Record<string, unknown> | null>(`/ai/eval/runs/${encodeURIComponent(taskId)}`);
  return toEvalTask(raw);
}

/** 最近任务：按 createdAt 倒序，**包含 cancelled**，调用方自己按需过滤 */
export async function listEvalTasksApi(limit = 5): Promise<EvalTask[]> {
  const raw = await requestClient.get<Record<string, unknown> | null>('/ai/eval/runs/list', {
    params: { limit },
  });
  const list = Array.isArray(raw?.list) ? (raw?.list as unknown[]) : [];
  return list.map((item) => toEvalTask(item)).filter((item): item is EvalTask => item !== null);
}

/**
 * 取消：`running` 下返回 cancelled，但 **runner 可能几十秒后才真正停下**。
 * 文案要写「已请求取消，正在停止」。
 */
export async function cancelEvalTaskApi(taskId: string): Promise<void> {
  await requestClient.post(`/ai/eval/runs/${encodeURIComponent(taskId)}/cancel`);
}

/* ───────────────────── 能力规则 ───────────────────── */

export interface CapabilityRuleSet {
  version: string;
  /** mongo = 库里正式版本；bootstrap = 内置兜底 */
  source: string;
  active: boolean;
  /** 能力标签清单（如 filter / kpi / trend / table） */
  capabilities: string[];
  rules: Record<string, unknown> | null;
  note: string;
  updatedAt: string | null;
  updatedBy: string | null;
}

function toCapabilityRuleSet(raw: unknown): CapabilityRuleSet | null {
  if (!raw || typeof raw !== 'object') return null;
  const source = raw as Record<string, unknown>;
  const version = toText(source.version);
  if (!version) return null;
  return {
    version,
    source: toText(source.source) || 'none',
    active: source.active === true,
    capabilities: Array.isArray(source.capabilities) ? source.capabilities.map((item) => toText(item)) : [],
    rules: (source.rules as Record<string, unknown> | undefined) ?? null,
    note: toText(source.note),
    updatedAt: toText(source.updatedAt) || null,
    updatedBy: toText(source.updatedBy) || null,
  };
}

export async function getActiveCapabilityRulesApi(): Promise<CapabilityRuleSet | null> {
  const raw = await requestClient.get<Record<string, unknown> | null>('/ai/eval/capability-rules/active');
  return toCapabilityRuleSet(raw);
}

export async function listCapabilityRulesApi(): Promise<CapabilityRuleSet[]> {
  const raw = await requestClient.get<Record<string, unknown> | null>('/ai/eval/capability-rules/list');
  const list = Array.isArray(raw?.list) ? (raw?.list as unknown[]) : [];
  return list.map((item) => toCapabilityRuleSet(item)).filter((item): item is CapabilityRuleSet => item !== null);
}

/** 动词白名单：后端返回 `{ list: [...] }` 的字符串数组，用于下拉 */
export async function getCapabilityVerbsApi(): Promise<string[]> {
  const raw = await requestClient.get<Record<string, unknown> | null>('/ai/eval/capability-rules/verbs');
  return Array.isArray(raw?.list) ? (raw?.list as unknown[]).map((item) => toText(item)) : [];
}

export interface CapabilityDryRunCase {
  caseId: string;
  capabilities: string[];
  /** 最近一次 run 的通过结果；取不到为 null */
  before: string | null;
  after: string;
  changed: boolean;
}

export interface CapabilityDryRunResult {
  version: string;
  baselineRunId: string | null;
  /** 参与试跑的用例数（声明了 capabilities 的） */
  total: number;
  /** 新规则下不通过的条数 */
  affected: number;
  /** 从通过变失败 —— 最需要人看的一类 */
  regressions: number;
  cases: CapabilityDryRunCase[];
}

/**
 * 规则试跑：**零 token、秒级**，不跑生成，只拿历史 schema 重新判一遍。
 * `baselineRunId` 传 `'latest'` 或省略都取最新。
 */
export async function dryRunCapabilityRulesApi(payload: {
  version?: string;
  baselineRunId?: string;
}): Promise<CapabilityDryRunResult | null> {
  const raw = await requestClient.post<Record<string, unknown> | null>('/ai/eval/capability-rules/dry-run', {
    ...(payload.version ? { version: payload.version } : {}),
    ...(payload.baselineRunId ? { baselineRunId: payload.baselineRunId } : {}),
  });
  if (!raw) return null;
  const cases = Array.isArray(raw.cases) ? raw.cases : [];
  return {
    version: toText(raw.version),
    baselineRunId: toText(raw.baselineRunId) || null,
    total: toNumber(raw.total),
    affected: toNumber(raw.affected),
    regressions: toNumber(raw.regressions),
    cases: cases.map((item) => {
      const entry = (item ?? {}) as Record<string, unknown>;
      return {
        caseId: toText(entry.caseId),
        capabilities: Array.isArray(entry.capabilities) ? entry.capabilities.map((cap) => toText(cap)) : [],
        before: toText(entry.before) || null,
        after: toText(entry.after),
        changed: entry.changed === true,
      };
    }),
  };
}
