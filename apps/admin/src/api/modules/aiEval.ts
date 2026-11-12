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
    generatedAt: string;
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
    totalCases: number;
    avgDriftScore: number;
  }

  export interface DriftRunLatest extends DriftRunSummary {
    cases: DriftCaseSummary[];
  }

  export interface DriftTrendPoint {
    runId: string;
    generatedAt: string;
    schemaRate: number;
    applyRate: number;
    stable: number;
    breaking: number;
    avgDriftScore: number;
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

export async function getDriftLatestApi(): Promise<AiEvalApi.DriftRunLatest | null> {
  const data = await requestClient.get<AiEvalApi.DriftRunLatest | null>('/ai/eval/drift/latest');
  return data ?? null;
}

/** 基线列表：按 runId 倒序，只带汇总；`limit` 后端上限 100 */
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
  });
  return Array.isArray(data) ? data : [];
}

export async function getDriftDetailApi(runId: string, caseId: string): Promise<AiEvalApi.DriftCaseDetail | null> {
  const data = await requestClient.get<AiEvalApi.DriftCaseDetail | null>('/ai/eval/drift/detail', {
    params: { runId, caseId },
  });
  return data ?? null;
}
