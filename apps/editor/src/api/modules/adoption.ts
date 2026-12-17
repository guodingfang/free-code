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
  /**
   * 当前页面 id。**采集链路靠 (messageId, pageId) 把「AI 初稿」和「人改完的最终版」配对**，
   * 缺了它采不到样本，也就没有候选、没有新题。
   */
  pageId?: string;
  /** 可选改动比例 0~1；暂不传也能用 */
  editedRatio?: number;
}

export interface AdoptionResult {
  /** `false` 是**正常返回**（没匹配到生成记录），不是错误 */
  updated: boolean;
  reason?: string;
  adoption: AdoptionAction | null;
  /** 这次有没有采到训练样本（旁路信息，不要弹错误框） */
  captured: boolean;
  sampleId: string | null;
  /** captured=false 时的原因：no_pageId / page_not_found / error:* */
  captureReason: string | null;
  /** 本次生成实际注入的记忆（最多几条）；updated=false 时通常为空 */
  memories: AdoptionMemory[];
}

export interface AdoptionMemory {
  id: string;
  title: string;
  kind: string;
  status: string | null;
}

export function toAdoptionMemories(raw: unknown): AdoptionMemory[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      const entry = (item ?? {}) as Record<string, unknown>;
      const id = typeof entry.id === 'string' ? entry.id : '';
      if (!id) return null;
      return {
        id,
        title: typeof entry.title === 'string' ? entry.title : '',
        kind: typeof entry.kind === 'string' ? entry.kind : '',
        status: typeof entry.status === 'string' ? entry.status : null,
      };
    })
    .filter((item): item is AdoptionMemory => item !== null);
}

export async function reportAdoptionApi(payload: AdoptionPayload): Promise<AdoptionResult | null> {
  const raw = await requestClient.post<Record<string, unknown> | null>('/ai/quality/adoption', payload);
  if (!raw) return null;
  const action = typeof raw.adoption === 'string' ? (raw.adoption as AdoptionAction) : null;
  return {
    updated: raw.updated === true,
    reason: typeof raw.reason === 'string' ? raw.reason : undefined,
    adoption: action,
    captured: raw.captured === true,
    sampleId: typeof raw.sampleId === 'string' ? raw.sampleId : null,
    captureReason: typeof raw.captureReason === 'string' ? raw.captureReason : null,
    memories: toAdoptionMemories(raw.memories),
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
