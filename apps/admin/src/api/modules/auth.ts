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

/** 平台鉴权接口，走本应用 `requestClient`（带 authorization 拦截器、令牌刷新），不走页面数据引擎专用的 `@free-code/utils/axios`。 */

/** POST /api/auth/login —— 返回完整信封（不是 data 节点）：业务失败也是 HTTP 200，store 靠 `message` 提示用户。 */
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
 * POST /api/auth/ticket —— 申领一次性票据，仅用于打开 editor / renderer，不参与 admin 鉴权；失败返回 null，调用方降级为不带票打开。
 * 放在 `src/api/*` 而非 store 里，因为 `utils/open.ts` 需要普通函数调用。
 */
export async function requestTicketApi(target: TicketTarget): Promise<TicketResult | null> {
  // 后端 TicketDTO 是 `{ target }`，target 只有 editor / renderer
  return requestClient.post<AuthApi.TicketVO>('/auth/ticket', { target });
}

/** POST /api/auth/exchange —— **超时不能省**：editor / renderer 在 `mount()` 前 await，后端挂起会把挂载永久卡死成白屏；业务失败返回 null。 */
export function exchangeTicketApi(ticket: string): Promise<ExchangeResult | null> {
  return requestClient.post<ExchangeResult | null>('/auth/exchange', { ticket }, { timeout: 5000 });
}

/** POST /api/auth/logout —— `token` 必须显式传 authorization：store 调完即清 localStorage，拦截器到微任务时已读不到 token。 */
export function logoutApi(payload: { token?: string; refreshToken?: string }): Promise<unknown> {
  const { token, refreshToken } = payload;
  return requestClient.post(
    '/auth/logout',
    { refreshToken },
    token ? { headers: { authorization: `Bearer ${token}` } } : undefined,
  );
}
