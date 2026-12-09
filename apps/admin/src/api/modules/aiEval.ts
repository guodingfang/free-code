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

  /**
   * 断言：**只有这 20 个键有效**（`GET /cases/keys` 是权威清单）。
   *
   * `capabilities` / `minSelectOptions` / `requiredStyleKeys` / `maxWarnings` **已退役**：
   * 写了不报错，但不产生任何检查项 —— 等于假断言。所以它们不进类型，
   * 由 `extra` 兜住并在展示层显性标出「已退役」。
   */
  export interface EvalCaseExpect {
    /* usability */
    maxErrors?: number;
    forbidInventedApis?: boolean;
    /* observation */
    requiredTypes: string[];
    requiredAnyTypes: string[];
    forbiddenTypes: string[];
    childRules: string[];
    requiredApis: EvalCaseRequiredApi[];
    requiredDataSources: string[];
    requiredDicts: string[];
    requiredVariables: string[];
    requiredFields: string[];
    requiredSeriesTypes: string[];
    forbiddenSeriesTypes: string[];
    minDataCards?: number;
    maxDataCards?: number;
    minTableColumns?: number;
    maxTableColumns?: number;
    maxChartGrids?: number;
    minAnyTypeCount?: number;
    maxAnyTypeCount?: number;
  }

  /** 题目来源：`sample` 从真实协作样本派生，`manual` 人手登记 */
  export type EvalCaseSource = 'sample' | 'manual';

  /** 题目的来路：这题是哪条样本 / 哪个候选变来的 */
  export interface EvalCaseProvenance {
    sampleId: string | null;
    candidateId: string | null;
  }

  export interface EvalCaseSample {
    id: string;
    name: string;
    category: string;
    scene: string;
    moduleId: string;
    prompt: string;
    expect: EvalCaseExpect;
    /** expect 里认不出的键（多为已退役键）：展示层要提示「不产生检查项」 */
    unknownExpectKeys: Record<string, unknown>;
    /** 每条断言为什么这么要求 */
    expectNotes: Record<string, string>;
    source: EvalCaseSource;
    provenance: EvalCaseProvenance;
    /** 题目状态：`active` 参与评测，`disabled` 不跑 */
    status: string;
    setVersion: string;
    createdBy: string;
    createdAt: string;
    updatedAt: string;
  }

  /** 版本列表项：只有汇总，不含 samples */
  export interface EvalCaseSetSummary {
    version: string;
    purpose: string;
    /** 有效题目数（可能小于 totalCases：有被禁用的） */
    caseCount: number;
    totalCases: number;
    /** 旧字段：等于 caseCount，保留兼容 */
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
    caseCount: number;
    totalCases: number;
    importedBy: string;
    createdAt: string;
    updatedAt: string;
    /** 评测运行环境：模块、基础页面、前端地址 */
    environment: Record<string, string>;
    /** 判定口径：schema / structure / bindings / chart 各自怎么算过 */
    judging: Record<string, string>;
    /** 已知缺口：解释「为什么某些失败不算 bug」，必须展示 */
    knownGaps: string[];
    samples: EvalCaseSample[];
  }

  /** 题库健康度：单题的 verdict 由后端按样本量判（<3 次一律 healthy，不下结论） */
  export type CaseVerdict = 'healthy' | 'too_easy' | 'too_hard' | 'stale';

  export interface CaseHealthItem {
    caseId: string;
    caseName: string;
    runs: number;
    passed: number;
    passRate: number | null;
    requirementRate: number | null;
    lastFailingAt: string | null;
    verdict: CaseVerdict;
  }

  export interface CaseHealth {
    windowDays: number;
    summary: {
      total: number;
      healthy: number;
      tooEasy: number;
      tooHard: number;
      stale: number;
      hints: string[];
    };
    cases: CaseHealthItem[];
  }

  /** 断言键 → 效力（usability 影响可用率，observation 只观察） */
  export interface CaseKeys {
    keys: Record<string, string>;
    active: string;
    disabled: string;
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

/** 权威的 20 个断言键：认不出的键不进 expect，收进 unknownExpectKeys 供展示层提示 */
const KNOWN_EXPECT_KEYS = [
  'maxErrors',
  'forbidInventedApis',
  'requiredTypes',
  'requiredAnyTypes',
  'forbiddenTypes',
  'childRules',
  'minDataCards',
  'maxDataCards',
  'minTableColumns',
  'maxTableColumns',
  'maxChartGrids',
  'minAnyTypeCount',
  'maxAnyTypeCount',
  'requiredApis',
  'requiredDataSources',
  'requiredDicts',
  'requiredVariables',
  'requiredFields',
  'requiredSeriesTypes',
  'forbiddenSeriesTypes',
] as const;

function toCaseExpect(raw: Record<string, unknown> | null | undefined): {
  expect: AiEvalApi.EvalCaseExpect;
  unknownExpectKeys: Record<string, unknown>;
} {
  const source = raw ?? {};
  const apis = Array.isArray(source.requiredApis) ? source.requiredApis : [];
  const expect: AiEvalApi.EvalCaseExpect = {
    requiredTypes: toTextArray(source.requiredTypes),
    requiredAnyTypes: toTextArray(source.requiredAnyTypes),
    forbiddenTypes: toTextArray(source.forbiddenTypes),
    childRules: toTextArray(source.childRules),
    requiredApis: apis
      .map((item) => ({ urlContains: toText((item as Record<string, unknown>)?.urlContains) }))
      .filter((item) => item.urlContains),
    requiredDataSources: toTextArray(source.requiredDataSources),
    requiredDicts: toTextArray(source.requiredDicts),
    requiredVariables: toTextArray(source.requiredVariables),
    requiredFields: toTextArray(source.requiredFields),
    requiredSeriesTypes: toTextArray(source.requiredSeriesTypes),
    forbiddenSeriesTypes: toTextArray(source.forbiddenSeriesTypes),
    ...(source.minDataCards === undefined ? {} : { minDataCards: toNumber(source.minDataCards) }),
    ...(source.maxDataCards === undefined ? {} : { maxDataCards: toNumber(source.maxDataCards) }),
    ...(source.minTableColumns === undefined ? {} : { minTableColumns: toNumber(source.minTableColumns) }),
    ...(source.maxTableColumns === undefined ? {} : { maxTableColumns: toNumber(source.maxTableColumns) }),
    ...(source.maxChartGrids === undefined ? {} : { maxChartGrids: toNumber(source.maxChartGrids) }),
    ...(source.minAnyTypeCount === undefined ? {} : { minAnyTypeCount: toNumber(source.minAnyTypeCount) }),
    ...(source.maxAnyTypeCount === undefined ? {} : { maxAnyTypeCount: toNumber(source.maxAnyTypeCount) }),
    ...(source.maxErrors === undefined ? {} : { maxErrors: toNumber(source.maxErrors) }),
    ...(typeof source.forbidInventedApis === 'boolean' ? { forbidInventedApis: source.forbidInventedApis } : {}),
  };
  const unknownExpectKeys: Record<string, unknown> = {};
  Object.entries(source).forEach(([key, value]) => {
    if ((KNOWN_EXPECT_KEYS as readonly string[]).includes(key)) return;
    if (value === undefined || value === null) return;
    unknownExpectKeys[key] = value;
  });
  return { expect, unknownExpectKeys };
}

function toProvenance(raw: unknown): AiEvalApi.EvalCaseProvenance {
  const source = (raw ?? {}) as Record<string, unknown>;
  return {
    sampleId: toText(source.sampleId) || null,
    candidateId: toText(source.candidateId) || null,
  };
}

function toCaseSource(value: unknown): AiEvalApi.EvalCaseSource {
  return toText(value) === 'sample' ? 'sample' : 'manual';
}

export function toCaseSample(raw: Record<string, unknown>): AiEvalApi.EvalCaseSample {
  const { expect, unknownExpectKeys } = toCaseExpect(raw.expect as Record<string, unknown> | undefined);
  const notes = (raw.expectNotes ?? {}) as Record<string, unknown>;
  const expectNotes: Record<string, string> = {};
  Object.entries(notes).forEach(([key, value]) => {
    const text = toText(value);
    if (text) expectNotes[key] = text;
  });
  return {
    id: toText(raw.id),
    name: toText(raw.name),
    category: toText(raw.category),
    scene: toText(raw.scene),
    moduleId: toText(raw.moduleId),
    prompt: toText(raw.prompt),
    expect,
    unknownExpectKeys,
    expectNotes,
    source: toCaseSource(raw.source),
    provenance: toProvenance(raw.provenance),
    status: toText(raw.status) || 'active',
    setVersion: toText(raw.setVersion),
    createdBy: toText(raw.createdBy),
    createdAt: toText(raw.createdAt),
    updatedAt: toText(raw.updatedAt),
  };
}

function toCaseSet(raw: Record<string, unknown> | null | undefined): AiEvalApi.EvalCaseSet | null {
  if (!raw) return null;
  const samples = Array.isArray(raw.samples) ? raw.samples : [];
  const knownGaps = raw.knownGaps;
  return {
    version: toText(raw.version),
    purpose: toText(raw.purpose),
    active: raw.active === true,
    // 详情接口不返回 sampleCount，用 samples 长度兜底
    sampleCount: toNumber(raw.sampleCount) || samples.length,
    caseCount:
      toNumber(raw.caseCount) ||
      samples.filter((item) => toText((item as Record<string, unknown>)?.status) !== 'disabled').length,
    totalCases: toNumber(raw.totalCases) || samples.length,
    importedBy: toText(raw.importedBy),
    createdAt: toText(raw.createdAt),
    updatedAt: toText(raw.updatedAt),
    environment: (raw.environment as Record<string, string>) ?? {},
    judging: (raw.judging as Record<string, string>) ?? {},
    // 实测 knownGaps 可能是对象形态：按值转成文案数组，不要假设一定是数组
    knownGaps: Array.isArray(knownGaps)
      ? toTextArray(knownGaps)
      : Object.entries((knownGaps ?? {}) as Record<string, unknown>).map(([key, value]) => `${key}：${toText(value)}`),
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
  return list.map((item) => {
    // caseCount / totalCases 是字符串（Long 序列化）；sampleCount 是旧字段，缺省用 caseCount 兜底
    const caseCount = toNumber(item.caseCount) || toNumber(item.sampleCount);
    return {
      version: toText(item.version),
      purpose: toText(item.purpose),
      caseCount,
      totalCases: toNumber(item.totalCases) || caseCount,
      sampleCount: toNumber(item.sampleCount) || caseCount,
      active: item.active === true,
      importedBy: toText(item.importedBy),
      createdAt: toText(item.createdAt),
      updatedAt: toText(item.updatedAt),
    };
  });
}

/** 题库里的题目列表（按版本 + 状态）；不含详情里的 environment / judging */
export async function listCasesApi(
  version: string,
  status: '' | 'active' | 'disabled' = '',
): Promise<AiEvalApi.EvalCaseSample[]> {
  const data = await requestClient.get<Record<string, unknown> | null>('/ai/eval/cases/cases', {
    params: { version, status },
    timeout: EVAL_TIMEOUT,
  });
  const list = Array.isArray(data?.list) ? (data?.list as Record<string, unknown>[]) : [];
  return list.map((item) => toCaseSample(item));
}

/** 单题详情：与列表同形（多返回 expectNotes / provenance） */
export async function getCaseApi(id: string): Promise<AiEvalApi.EvalCaseSample | null> {
  const data = await requestClient.get<Record<string, unknown> | null>('/ai/eval/cases/case', {
    params: { id },
    timeout: EVAL_TIMEOUT,
  });
  return data ? toCaseSample(data) : null;
}

/** 启用 / 禁用题目：禁用的题不参与评测，但不删（历史 run 仍可比） */
export async function setCaseStatusApi(
  id: string,
  status: 'active' | 'disabled',
): Promise<AiEvalApi.EvalCaseSample | null> {
  const data = await requestClient.post<Record<string, unknown> | null>('/ai/eval/cases/status', { id, status });
  return data ? toCaseSample(data) : null;
}

/**
 * 建题库版本。`activate` 会把它设成生效版本 —— 后续所有评测与生成注入都以它为准，
 * 调用方必须二次确认。
 */
export async function createCaseSetApi(payload: {
  version: string;
  purpose: string;
  activate: boolean;
}): Promise<AiEvalApi.EvalCaseSet | null> {
  const data = await requestClient.post<Record<string, unknown> | null>('/ai/eval/cases/sets', payload);
  return toCaseSet(data);
}

/**
 * 删题库版本。
 *
 * 后端会拒绝两种：正在生效（`1200`，先切别的版本）、版本下还有题且没带 `force`
 * （`1200`，带 `force=true` 才能连题一起删）。调用方按 message 区分，别笼统报错。
 */
export async function deleteCaseSetApi(
  version: string,
  force = false,
): Promise<{ version: string; deleted: boolean; deletedCases: number } | null> {
  const data = await requestClient.post<Record<string, unknown> | null>('/ai/eval/cases/sets/delete', null, {
    params: { version, force },
  });
  if (!data) return null;
  return {
    version: toText(data.version),
    deleted: data.deleted === true,
    deletedCases: toNumber(data.deletedCases),
  };
}

/** 题库健康度：发现「永远通过 / 永远不过 / 从没跑过」的题 */
export async function getCaseHealthApi(days = 30): Promise<AiEvalApi.CaseHealth | null> {
  const data = await requestClient.get<Record<string, unknown> | null>('/ai/eval/cases/health', {
    params: { days },
    timeout: EVAL_TIMEOUT,
  });
  if (!data) return null;
  const summary = (data.summary ?? {}) as Record<string, unknown>;
  const cases = Array.isArray(data.cases) ? data.cases : [];
  return {
    windowDays: toNumber(data.windowDays) || days,
    summary: {
      total: toNumber(summary.total),
      healthy: toNumber(summary.healthy),
      tooEasy: toNumber(summary.tooEasy),
      tooHard: toNumber(summary.tooHard),
      stale: toNumber(summary.stale),
      hints: toTextArray(summary.hints),
    },
    cases: cases.map((item) => {
      const entry = (item ?? {}) as Record<string, unknown>;
      return {
        caseId: toText(entry.caseId),
        caseName: toText(entry.caseName),
        runs: toNumber(entry.runs),
        passed: toNumber(entry.passed),
        passRate: toNumberOrNull(entry.passRate),
        requirementRate: toNumberOrNull(entry.requirementRate),
        lastFailingAt: toText(entry.lastFailingAt) || null,
        verdict: toCaseVerdict(entry.verdict),
      };
    }),
  };
}

function toCaseVerdict(value: unknown): AiEvalApi.CaseVerdict {
  const text = toText(value);
  return text === 'too_easy' || text === 'too_hard' || text === 'stale' ? text : 'healthy';
}

/** 断言键的权威清单（键 → usability / observation）；写题表单的补全用它 */
export async function getCaseKeysApi(): Promise<AiEvalApi.CaseKeys | null> {
  const data = await requestClient.get<Record<string, unknown> | null>('/ai/eval/cases/keys');
  if (!data) return null;
  const keys = (data.keys ?? {}) as Record<string, unknown>;
  const result: Record<string, string> = {};
  Object.entries(keys).forEach(([key, value]) => {
    result[key] = toText(value);
  });
  return {
    keys: result,
    active: toText(data.active) || 'active',
    disabled: toText(data.disabled) || 'disabled',
  };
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
// ab_* 只用于展示历史任务（A/B 已下线），新任务不会再产生这些阶段
/**
 * struct = 生成 + 结构校验 + 能力规则 + 漂移；
 * full = 再加浏览器烟测（需要 Chrome）。
 *
 * 变体 A/B（旧 `ab`）已移除：`runs/start` 不再接受 `mode=ab`，
 * 判别不出两种提示词的差异（11 条题时 1 条 = 9pt，同题三轮会 4/11、9/11、7/11 波动）。
 */
export type EvalRunMode = 'struct' | 'full';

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

/**
 * 成本预告。**三态**（`unknown` / `empty` / 正常），不要把它们混成「数字偏大」：
 *
 * | 情况 | 返回 |
 * |---|---|
 * | 正常 | `generations / minutes / tokens` 有值 |
 * | 读不到规模 | 三者 `null` + `unknown=true` + `unknownReason`（**开始按钮仍可点**，执行时会按真实内容跑） |
 * | 题库空 | 三者 `null`？不 —— 后端给 `generations=0`，并置 `empty=true` + `emptyReason`（**开始按钮要禁用**，后端会拒绝） |
 */
export interface EvalCostEstimate {
  /** 总生成次数；`unknown` 时为 null */
  generations: number | null;
  /** 预计分钟数；`unknown` 时为 null */
  minutes: number | null;
  /** 估算值（18_000 × 次数）；`unknown` 时为 null。误差按 ±50% 看，不要当精确数展示 */
  tokens: number | null;
  mode: EvalRunMode;
  needsBrowser: boolean;
  /** 臂数（历史两臂模式为 2），当前恒为 1 */
  arms: number;
  /** 后端给的说明文案，可直接展示 */
  note: string;
  /** 读不到题库规模：数字不可信，但**可以发起**（执行时按真实内容跑） */
  unknown: boolean;
  /** 读不到时的原因，直接展示 */
  unknownReason: string;
  /** 题库里没有可跑的题：**不能发起**，后端会拒绝 */
  empty: boolean;
  /** 题库为空时的原因，直接展示 */
  emptyReason: string;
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
  /**
   * 当前正在跑哪一条（形如 `P2-G05`；历史 A/B 任务会是 `基线:P2-G05`）。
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
  // 历史 ab 任务按 struct 展示：它已经不会再被发起，保留一个假枚举只会误导调用方
  return toText(value) === 'full' ? 'full' : 'struct';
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
 * **必须传 `mode`**：不同模式的 generation 次数不同，前端不要自己乘。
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
  // 三者可能是 null（unknown / empty）：不能 toNumber 补成 0，那会被读成「跑 0 次也要 0 分钟」
  return {
    generations: toNumberOrNull(raw.generations),
    minutes: toNumberOrNull(raw.minutes),
    tokens: toNumberOrNull(raw.tokens),
    mode: toRunMode(raw.mode),
    needsBrowser: raw.needsBrowser === true,
    arms: toNumber(raw.arms) || 1,
    note: toText(raw.note),
    unknown: raw.unknown === true,
    unknownReason: toText(raw.unknownReason),
    empty: raw.empty === true,
    emptyReason: toText(raw.emptyReason),
  };
}

export interface StartEvalRunPayload {
  mode: EvalRunMode;
  /** 空数组 = 全量用例集 */
  caseIds?: string[];
  repeat?: number;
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
