import type { ApiResponse, TicketResult, TicketTarget } from '@free-code/types';
import { post } from './request';

/**
 * POST /api/auth/ticket —— 申领一次性票据（F-1，见 docs/F1票据登录态实施方案.md §3.1）。
 *
 * 放在各 app 自己的 `src/api/*` 而不是 store 里：`utils/open.ts` 需要一个普通函数来调用，
 * 而 admin 的 auth 请求（login / user）都在 store 内联、不对外暴露。
 * 票据只用于"打开 editor / renderer 时把登录态带过去"，不参与 admin 自身的鉴权。
 */
export async function requestTicket(target: TicketTarget): Promise<ApiResponse<TicketResult>> {
  return post<TicketResult>('/auth/ticket', { target });
}
