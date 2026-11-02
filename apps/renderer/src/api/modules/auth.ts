import type {
  ApiResponse,
  AuthUserResult,
  ExchangeResult,
  LoginResult,
  TicketResult,
  TicketTarget,
} from '@free-code/types';
import { rendererRequestClient as requestClient } from '@free-code/renderer/runtime';

/** 平台鉴权接口：走本应用 requestClient（登录态），不走页面数据引擎的 `@free-code/utils/axios`。 */

/** 返回完整信封：业务失败也是 HTTP 200，store 要用 message 提示 */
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

export async function requestTicketApi(target: TicketTarget): Promise<TicketResult | null> {
  return requestClient.post<TicketResult>('/auth/ticket', { target });
}

/**
 * 超时不能省：bootstrapFromTicket 在 mount() 前 await 它，后端挂起会永久卡死挂载；
 * 失败必须快速降级为未登录启动。
 */
export function exchangeTicketApi(ticket: string): Promise<ExchangeResult | null> {
  return requestClient.post<ExchangeResult | null>('/auth/exchange', { ticket }, { timeout: 5000 });
}

/**
 * token 必须显式带上：store 调完即清 localStorage，而拦截器要等微任务，那时已读不到 token。
 */
export function logoutApi(payload: { token?: string; refreshToken?: string }): Promise<unknown> {
  const { token, refreshToken } = payload;
  return requestClient.post(
    '/auth/logout',
    { refreshToken },
    token ? { headers: { authorization: `Bearer ${token}` } } : undefined,
  );
}
