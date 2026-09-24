import type { TicketResult, TicketTarget } from '@free-code/types';
import { requestClient } from '@/api/request';

export namespace AuthApi {
  /** 后端 TicketVO（快照 #/components/schemas/TicketVO）。与域类型 TicketResult 同形，无需收敛 */
  export interface TicketVO {
    ticket: string;
    /** integer(int32)，是数字不是字符串 */
    expiresIn: number;
  }
}

/**
 * POST /api/auth/ticket —— 申领一次性票据（F-1，见 docs/F1票据登录态实施方案.md §3.1）。
 *
 * 放在各 app 自己的 `src/api/*` 而不是 store 里：`utils/open.ts` 需要一个普通函数来调用，
 * 而 admin 的 auth 请求（login / user）都在 store 内联、不对外暴露。
 * 票据只用于"打开 editor / renderer 时把登录态带过去"，不参与 admin 自身的鉴权。
 */
export async function requestTicketApi(target: TicketTarget): Promise<TicketResult> {
  // 后端 TicketDTO 是 `{ target }`，且 target 只有 editor / renderer 两个取值（与 TicketTarget 一致）
  return requestClient.post<AuthApi.TicketVO>('/auth/ticket', { target });
}
