import type {
  ApiResponse,
  AuthUserResult,
  ExchangeResult,
  LoginResult,
  TicketResult,
  TicketTarget,
} from '@free-code/types';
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
 * 平台鉴权接口（login / user / ticket / exchange / logout）。
 *
 * 走本应用自己的 `requestClient`（带 authorization 拦截器、错误提示、令牌刷新），**不走**
 * `@free-code/utils/axios` —— 后者是页面数据引擎（组件数据源 / 页面接口）专用的客户端，
 * 不承担平台登录态。store 侧通过 `configureUserAuthApi` 注入这些实现，
 * 见 `packages/store/src/modules/user.ts`。
 */

/**
 * POST /api/auth/login —— 返回**完整信封**（不是 data 节点）：
 * 业务失败也是 HTTP 200，store 要靠信封里的 `message` 提示用户。
 */
export function loginApi(username: string, password: string): Promise<ApiResponse<LoginResult>> {
  return requestClient.post<ApiResponse<LoginResult>>(
    '/auth/login',
    { username, password },
    { responseReturn: 'body' },
  );
}

/** GET /api/auth/user —— 当前用户 + 权限码；同样保留信封，失败时 store 要用 message */
export function currentUserApi(): Promise<ApiResponse<AuthUserResult>> {
  return requestClient.get<ApiResponse<AuthUserResult>>('/auth/user', { responseReturn: 'body' });
}

/**
 * POST /api/auth/ticket —— 申领一次性票据（F-1，见 docs/F1票据登录态实施方案.md §3.1）。
 *
 * 放在各 app 自己的 `src/api/*` 而不是 store 里：`utils/open.ts` 需要一个普通函数来调用。
 * 票据只用于"打开 editor / renderer 时把登录态带过去"，不参与 admin 自身的鉴权。
 * 返回 `data` 节点；失败时（业务失败）为 null，由调用方降级为不带票据打开。
 */
export async function requestTicketApi(target: TicketTarget): Promise<TicketResult | null> {
  // 后端 TicketDTO 是 `{ target }`，且 target 只有 editor / renderer 两个取值（与 TicketTarget 一致）
  return requestClient.post<AuthApi.TicketVO>('/auth/ticket', { target });
}

/**
 * POST /api/auth/exchange —— 用一次性票据换一对令牌（F-1 §3.1）。
 *
 * **超时不能省**：editor / renderer 在 `mount()` 之前 await 兑换，后端挂起（网关黑洞、DNS 卡住）
 * 会把挂载永久卡死 —— 用户看到的是一片白屏。超时后按"兑换失败"降级为未登录启动。
 * `responseReturn` 用默认的 `data`：业务失败（票据过期 / 已用过）即 null，调用方只关心成败。
 */
export function exchangeTicketApi(ticket: string): Promise<ExchangeResult | null> {
  return requestClient.post<ExchangeResult | null>('/auth/exchange', { ticket }, { timeout: 5000 });
}

/**
 * POST /api/auth/logout —— 登出（拉黑 jti + 通知服务端广播）。
 *
 * 传进来的 `token` 必须显式带上 authorization：store 调完这里就清 localStorage，
 * 而请求拦截器要等微任务才执行，那时已经读不到 token 了 —— 不带头，登出会变成匿名请求。
 */
export function logoutApi(payload: { token?: string; refreshToken?: string }): Promise<unknown> {
  const { token, refreshToken } = payload;
  return requestClient.post(
    '/auth/logout',
    { refreshToken },
    token ? { headers: { authorization: `Bearer ${token}` } } : undefined,
  );
}
