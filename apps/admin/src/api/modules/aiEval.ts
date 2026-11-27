import { requestClient } from '@/api/request';

/**
 * AI 生成质量 / 漂移看板；baseURL 已是 `VITE_BASE_URL`，路径不要再带 `/api`。
 * 四个接口都只读；`latest` / `detail` 在没有数据时返回 `data: null`。
 */
export namespace AiEvalApi {
  /**
   * 口径版本：**只用来判断相等**，不是版本号大小。
   * 历史上有 3 / 2 / 缺字段（按 1 处理）；相邻两点口径不同就不可比（见 `crossMetricVersion`）。
   */
  export const REGRESSION_METRIC_VERSION = 2;

  /**
   * 一次可用率回归的汇总。
   *
   * 迁移前的 run（metricVersion=1）没有 usable 字段，此时 `usable` / `usableRate` /
   * `observationGaps` 为 `null` —— 那是「当时没测这个指标」，不是「可用率 0」。
   */
  export interface RegressionPoint {
    runId: string;
    generatedAt: string | null;
    /** 可用（结构合法 + 有数据来源 + 真渲染通过）的用例数 */
    usable: number | null;
    totalCases: number;
    usableRate: number | null;
    /** 结构校验通过的用例数；`schemaValid/totalCases` 才是「结构通过率」 */
    schemaValid: number | null;
    metricVersion: number;
    /** 渲染了但得不出结论的条数（评测环境没有业务后端）——不是失败 */
    renderInconclusive: number;
    /** 观察项条数（组件选型 / 接口 / 字段），不影响成败 */
    observationGaps: number | null;
  }

  export interface RegressionLatest {
    /** 按 runId 正序，可直接画线 */
    points: RegressionPoint[];
    metricVersion: number;
    latest: RegressionPoint | null;
    previous: RegressionPoint | null;
    /** 相邻两次口径不同 → 趋势要断开，且不画 delta */
    crossMetricVersion: boolean;
    /** 本次 - 上次的可用率差；口径不同或任一侧无数据时为 null */
    delta: number | null;
    /** 退步的用例 id（上次可用、这次不可用） */
    regressed: string[];
    /** 修好的用例 id（上次不可用、这次可用） */
    fixed: string[];
    /** 两次共同测过的用例数：`regressed` 只在这个交集里比 */
    comparableCases: number;
    /**
     * `true` = 两次跑的用例集不一致，比较可能没意义。
     * 此时「0 条退步」不能读成健康，必须把 `note` 显示出来。
     */
    partialComparison: boolean;
    /** 后端给的中文说明（退步明细 / 只比了 N 条），可直接展示 */
    note: string | null;
  }

  /**
   * 渲染结论，来自「真渲染」而不是结构校验。
   * `not_run` 与 `null` 都表示**没验证过**，不能显示成失败。
   */
  export type RenderStatus = 'not_run' | 'passed' | 'inconclusive' | 'failed';

  export interface RegressionCase {
    id: string;
    usable: boolean;
    schemaValid: boolean;
    /** 观察项：组件选型 / 具体接口 / 字段名，不影响成败 */
    observations: string[];
    /** 所有没达标的检查项，**含观察项** */
    failed: string[];
    /**
     * 真正的硬失败项（后端已按判定口径算好，**不要**再手算 `failed - observations`）。
     * 老 run 缺该字段时后端做了同样口径的兜底。
     */
    failedHardChecks: string[];
    renderStatus: RenderStatus | null;
  }
}

/**
 * 看板接口必须有超时：任一请求挂起会让整页永远停在「正在同步」，
 * 用户既看不到数据也看不到失败，只能刷新页面。
 */
const EVAL_TIMEOUT = 20_000;

function toRegressionPoint(raw: unknown): AiEvalApi.RegressionPoint | null {
  if (!raw || typeof raw !== 'object') return null;
  const source = raw as Record<string, unknown>;
  const runId = toText(source.runId);
  if (!runId) return null;
  return {
    runId,
    generatedAt: toText(source.generatedAt) || null,
    // 老 run 没有 usable / usableRate：保持 null，「没测」与「0」必须能区分
    usable: toNumberOrNull(source.usable),
    totalCases: toNumber(source.totalCases),
    usableRate: toNumberOrNull(source.usableRate),
    schemaValid: toNumberOrNull(source.schemaValid),
    // 缺字段按 1 处理（迁移前的口径）
    metricVersion: toNumber(source.metricVersion) || 1,
    renderInconclusive: toNumber(source.renderInconclusive),
    observationGaps: toNumberOrNull(source.observationGaps),
  };
}

/** 可用率回归：最近 N 次评测的可用率 + 退步 / 修复用例 */
export async function getRegressionLatestApi(limit = 20): Promise<AiEvalApi.RegressionLatest> {
  const raw =
    (await requestClient.get<Record<string, unknown> | null>('/ai/eval/regression/latest', {
      params: { limit },
      timeout: EVAL_TIMEOUT,
    })) ?? {};
  const points = Array.isArray(raw.points) ? raw.points : [];
  return {
    points: points
      .map((item) => toRegressionPoint(item))
      .filter((item): item is AiEvalApi.RegressionPoint => item !== null),
    metricVersion: toNumber(raw.metricVersion) || AiEvalApi.REGRESSION_METRIC_VERSION,
    latest: toRegressionPoint(raw.latest),
    previous: toRegressionPoint(raw.previous),
    crossMetricVersion: raw.crossMetricVersion === true,
    delta: toNumberOrNull(raw.delta),
    regressed: Array.isArray(raw.regressed) ? raw.regressed.map((item) => toText(item)) : [],
    fixed: Array.isArray(raw.fixed) ? raw.fixed.map((item) => toText(item)) : [],
    comparableCases: toNumber(raw.comparableCases),
    partialComparison: raw.partialComparison === true,
    note: toText(raw.note) || null,
  };
}

const RENDER_STATUSES: AiEvalApi.RenderStatus[] = ['not_run', 'passed', 'inconclusive', 'failed'];

function toRenderStatus(value: unknown): AiEvalApi.RenderStatus | null {
  const text = toText(value);
  return (RENDER_STATUSES as string[]).includes(text) ? (text as AiEvalApi.RenderStatus) : null;
}

/** 单次 run 的逐用例结果 */
export async function getRegressionCasesApi(runId: string): Promise<AiEvalApi.RegressionCase[]> {
  const raw = await requestClient.get<Record<string, unknown> | null>('/ai/eval/regression/cases', {
    params: { runId },
    timeout: EVAL_TIMEOUT,
  });
  const list = Array.isArray(raw?.list) ? (raw?.list as unknown[]) : [];
  return list
    .map((item) => {
      const entry = (item ?? {}) as Record<string, unknown>;
      const id = toText(entry.id);
      if (!id) return null;
      return {
        id,
        // 成败只看 usable；failed 里混着观察项，不能拿来判失败
        usable: entry.usable === true,
        schemaValid: entry.schemaValid === true,
        observations: toTextArray(entry.observations),
        failed: toTextArray(entry.failed),
        // 老 run 没这个字段：回退到 failed 里能确定的部分由后端兜底，这里给空数组
        failedHardChecks: toTextArray(entry.failedHardChecks),
        renderStatus: toRenderStatus(entry.renderStatus),
      };
    })
    .filter((item): item is AiEvalApi.RegressionCase => item !== null);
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
/** null / 缺字段 / 非数字都返回 null：「没测」与「0」在可用率上语义完全不同 */
const toNumberOrNull = (value: unknown): number | null => {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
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
    timeout: EVAL_TIMEOUT,
  });
  return toCaseSet(data);
}

/** 历史版本列表，按更新时间倒序 */
export async function listCaseSetsApi(): Promise<AiEvalApi.EvalCaseSetSummary[]> {
  const data = await requestClient.get<Record<string, unknown> | null>('/ai/eval/cases/list', {
    timeout: EVAL_TIMEOUT,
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
    timeout: EVAL_TIMEOUT,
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
/**
 * 运行阶段，**稳定枚举**（`GET /ai/eval/runs/stages` 下发同一份）。
 *
 * 没有 `drift` / `apply` / `publish`：那三步随结构漂移一起删除了，永远不会再产生。
 * 给人看的文案在 `stageText`（可含动态内容，如「已完成 P2-G09」），不要拿它做逻辑判断。
 */
export type EvalTaskStage =
  'queued' | 'generate' | 'render' | 'ab_baseline' | 'ab_candidate' | 'ab_decide' | 'done' | 'cancelled';
/**
 * struct = 生成 + 结构校验 + 能力规则 + 漂移；
 * full = 再加浏览器烟测（需要 Chrome）；
 * ab = 变体两臂对比（基线臂不注入 / 候选臂注入），必须带 variantId 且用例 ≥ 5。
 */
export type EvalRunMode = 'struct' | 'full' | 'ab';

const TASK_STATUSES: EvalTaskStatus[] = ['queued', 'running', 'succeeded', 'failed', 'cancelled'];
const TASK_STAGES: EvalTaskStage[] = [
  'queued',
  'generate',
  'render',
  'ab_baseline',
  'ab_candidate',
  'ab_decide',
  'done',
  'cancelled',
];

export interface EvalCostEstimate {
  /** 总生成次数；`mode=ab` 时已含两臂（= 用例数 × 2 × repeat） */
  generations: number;
  /** 预计分钟数。2026-11-27 起后端返回数字（早期是字符串，归一仍兼容） */
  minutes: number;
  /** 估算值（18_000 × 次数），误差按 ±50% 看，不要当精确数展示 */
  tokens: number;
  mode: EvalRunMode;
  needsBrowser: boolean;
  /** 两臂模式（`mode=ab`）为 2，其余为 1 或缺失 */
  arms: number;
  /** 后端给的说明文案（如 A/B 两臂的解释），可直接展示 */
  note: string;
}

export interface EvalTask {
  taskId: string;
  status: EvalTaskStatus;
  mode: EvalRunMode;
  total: number;
  done: number;
  /** 0–100 整数，直接绑进度条 */
  progress: number;
  /** 运行阶段；后端给了认不出的值时是 null（不要当 queued） */
  stage: EvalTaskStage | null;
  /** 给人看的阶段文案，可含动态内容（「已完成 P2-G09」「渲染 P2-G07」）；极老数据为 null */
  stageText: string | null;
  runId: string | null;
  error: string | null;
  /** mode=ab 时是哪个变体 */
  variantId: string | null;
  /**
   * 当前正在跑哪一条（A/B 时形如 `基线:P2-G05` / `候选:P2-G05`）。
   * 没有它，长任务进度会长时间不动，用户会以为卡死。
   */
  currentCase: string | null;
  /** 后端给的补充提示（如卡住原因），可直接展示 */
  hint: string | null;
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

/**
 * stage 归一。
 *
 * 认不出来时**返回 null**，不要把未知值塞成 `queued`：
 * 那会在 `render` / `ab_*` 这类新阶段上谎报「排队中」，比不显示更误导。
 * 迁移前的老数据 `stage` 是中英混用的自由文本，后端读出时已归一，这里只是兜底。
 */
function toTaskStage(value: unknown): EvalTaskStage | null {
  const text = toText(value);
  return (TASK_STAGES as string[]).includes(text) ? (text as EvalTaskStage) : null;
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
    stageText: toText(source.stageText) || null,
    runId: toText(source.runId) || null,
    error: toText(source.error) || null,
    variantId: toText(source.variantId) || null,
    currentCase: toText(source.currentCase) || null,
    hint: toText(source.hint) || null,
    createdAt: toText(source.createdAt) || null,
    startedAt: toText(source.startedAt) || null,
    finishedAt: toText(source.finishedAt) || null,
    runnerOnline: source.runnerOnline === true,
  };
}

/**
 * 成本预告。
 *
 * **必须传 `mode`**：`mode=ab` 返回的是两臂口径（`generations` 已含 ×2），
 * 前端不要再自己乘。早期该接口忽略 mode、只按 struct 返回，所以有过一段自算逻辑。
 */
export async function getEvalCostEstimateApi(
  options: { repeat?: number; mode?: EvalRunMode } = {},
): Promise<EvalCostEstimate | null> {
  const raw = await requestClient.get<Record<string, unknown> | null>('/ai/eval/runs/estimate', {
    params: {
      repeat: options.repeat ?? 1,
      ...(options.mode ? { mode: options.mode } : {}),
    },
  });
  if (!raw) return null;
  return {
    generations: toNumber(raw.generations),
    minutes: toNumber(raw.minutes),
    tokens: toNumber(raw.tokens),
    mode: toRunMode(raw.mode),
    needsBrowser: raw.needsBrowser === true,
    arms: toNumber(raw.arms) || 1,
    note: toText(raw.note),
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
