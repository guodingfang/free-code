import { requestClient } from '@/api/request';
import type { AdoptionAction } from '@/ai/agent/adoptionPlan';

/**
 * 采用率上报（`POST /api/ai/quality/adoption`）。
 *
 * 编辑器里只用于 Agent 生成的采用结果，因此按 runId 定位（后端把 agent 的 runId
 * 通过 `X-Trace-Id` 写进了 free-ai 的生成指标，能精确命中那一轮）。
 *
 * 走深导入、不进 `api/index.ts` 桶：只有 AI 面板的保存路径用它。
 */

export type { AdoptionAction } from '@/ai/agent/adoptionPlan';

export interface AdoptionPayload {
  /** Agent 的 run id（后端也接受 traceId 别名） */
  runId: string;
  action: AdoptionAction;
  /** 可选改动比例 0~1；暂不传也能用 */
  editedRatio?: number;
}

export interface AdoptionResult {
  /** `false` 是**正常返回**（没匹配到生成记录），不是错误 */
  updated: boolean;
  reason?: string;
  adoption: AdoptionAction | null;
}

export async function reportAdoptionApi(payload: AdoptionPayload): Promise<AdoptionResult | null> {
  const raw = await requestClient.post<Record<string, unknown> | null>('/ai/quality/adoption', payload);
  if (!raw) return null;
  const action = typeof raw.adoption === 'string' ? (raw.adoption as AdoptionAction) : null;
  return {
    updated: raw.updated === true,
    reason: typeof raw.reason === 'string' ? raw.reason : undefined,
    adoption: action,
  };
}

/**
 * 埋点专用：吞掉所有失败。
 * 埋点是旁路——接口挂了绝不能影响保存流程，也不要因为 `updated=false` 重试。
 */
export async function reportAdoptionSafe(payload: AdoptionPayload): Promise<void> {
  try {
    await reportAdoptionApi(payload);
  } catch {
    // 静默
  }
}
