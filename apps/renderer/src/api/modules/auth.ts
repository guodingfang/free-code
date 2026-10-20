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
 * 平台鉴权接口（login / user / ticket / exchange / logout）。
 *
 * 走本应用自己的 `requestClient`（带 authorization 拦截器、错误提示、令牌刷新），**不走**
 * `@free-code/utils/axios` —— 后者是页面数据引擎（组件数据源 / 页面接口）专用的客户端，
 * 不承担平台登录态。store 侧通过 `configureUserAuthApi` 注入这些实现，
 * 见 `packages/store/src/modules/user.ts`。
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
 * POST /api/auth/ticket —— 申领一次性票据（renderer 一般用不到，与 store 的注入契约保持齐全）。
 * 返回 `data`；失败即 null。
 */
export async function requestTicketApi(target: TicketTarget): Promise<TicketResult | null> {
  return requestClient.post<TicketResult>('/auth/ticket', { target });
}

/**
 * POST /api/auth/exchange —— 用票据换一对令牌（F-1 §4.4）。
 *
 * **超时不能省**：`bootstrapFromTicket` 在 `mount()` 之前 await 它，后端挂起会把挂载永久卡死；
 * renderer 还有对外分享轨，兑换失败必须快速降级为未登录启动。
 * `responseReturn` 用默认的 `data`：业务失败即 null，调用方只关心成败。
 */
export function exchangeTicketApi(ticket: string): Promise<ExchangeResult | null> {
  return requestClient.post<ExchangeResult | null>('/auth/exchange', { ticket }, { timeout: 5000 });
}

/**
 * POST /api/auth/logout —— 登出。
 *
 * `token` 必须显式带上 authorization：store 调完这里就清 localStorage，
 * 而请求拦截器要等微任务才执行，那时已经读不到 token 了。
 */
export function logoutApi(payload: { token?: string; refreshToken?: string }): Promise<unknown> {
  const { token, refreshToken } = payload;
  return requestClient.post(
    '/auth/logout',
    { refreshToken },
    token ? { headers: { authorization: `Bearer ${token}` } } : undefined,
  );
}
