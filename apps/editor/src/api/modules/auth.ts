import type {
  ApiResponse,
  AuthUserResult,
  ExchangeResult,
  LoginResult,
  TicketResult,
  TicketTarget,
} from '@free-code/types';
import { requestClient } from '@/api/request';

/**
 * 平台鉴权接口，走本应用 `requestClient`（带 token / 错误提示 / 刷新），不走页面数据引擎的 axios。
 */

/** POST /api/auth/login —— 完整信封（业务失败也是 HTTP 200，store 要用 message 提示） */
export function loginApi(username: string, password: string): Promise<ApiResponse<LoginResult>> {
  return requestClient.post<ApiResponse<LoginResult>>(
    '/auth/login',
    { username, password },
    { responseReturn: 'body' },
  );
}

/** GET /api/auth/user —— 当前用户 + 权限码 */
export function currentUserApi(): Promise<ApiResponse<AuthUserResult>> {
  return requestClient.get<ApiResponse<AuthUserResult>>('/auth/user', { responseReturn: 'body' });
}

/**
 * 申领一次性票据；失败返回 null，由 `openWithTicket` 降级为无票据打开。
 */
export async function requestTicketApi(target: TicketTarget): Promise<TicketResult | null> {
  return requestClient.post<TicketResult>('/auth/ticket', { target });
}

/**
 * 票据换令牌；超时不能省 —— `bootstrapFromTicket` 在 mount 前 await 它，后端挂起会卡死启动。
 */
export function exchangeTicketApi(ticket: string): Promise<ExchangeResult | null> {
  return requestClient.post<ExchangeResult | null>('/auth/exchange', { ticket }, { timeout: 5000 });
}

/**
 * 登出要显式带 token：store 调完就清 localStorage，拦截器执行时已读不到。
 */
export function logoutApi(payload: { token?: string; refreshToken?: string }): Promise<unknown> {
  const { token, refreshToken } = payload;
  return requestClient.post(
    '/auth/logout',
    { refreshToken },
    token ? { headers: { authorization: `Bearer ${token}` } } : undefined,
  );
}
