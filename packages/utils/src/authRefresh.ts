import axios from 'axios';
import type { AxiosInstance } from 'axios';
import type { RequestClient } from '@free-code/request';
import { authenticateResponseInterceptor } from '@free-code/request';
import type { ApiResponse, RefreshResult } from '@free-code/types';

/**
 * F-3 刷新令牌：access token 失效时用 refresh token 换一对新令牌，并把原请求重放一次。
 * 背景、契约与取舍见 docs/F3刷新令牌实施方案.md。
 *
 * 改动本文件前务必先读三条**承重**结构：
 *
 * 1. **code 只用来识别失效，URL 才决定要不要刷新。** 业务码 1002 是双语义的：`/auth/exchange`
 *    的 1002 表示"兑换失败，照常启动"（契约 §4.9 明确要求，**绝不能**触发刷新），而普通请求的
 *    1002 才是"该刷新了"。所以识别出 1002（或 401）之后，必须再过一遍 URL 排除名单。
 * 2. **单飞（single-flight）。** 模块级 refreshPromise，并发请求共享同一次刷新。若 N 个请求
 *    各自去换令牌，服务端会把第 2 个起的旋转判成令牌泄露（复用检测），吊销整个 family
 *    → 用户被踢下线。这是"不做单飞"的真实后果，不是优化项。
 * 3. **跨标签页最终靠服务端宽限窗口兜底。** 本页已用 BroadcastChannel + storage 事件尽量协调，
 *    但 localStorage 没有跨标签页锁，而 `navigator.locks` 只在 SecureContext 可用
 *    （通过 IP 而非 localhost/HTTPS 访问时是 `undefined`），所以客户端无法根除竞态；
 *    服务端 30s 宽限内的重复提交会被幂等接住（见 utils/session.ts）。
 *
 * 刻意不做：主动/静默刷新（`expiresIn` 只落契约，前端不消费——按点刷新会造出
 * "所有标签页同时苏醒去刷新"的新竞态）；把 refresh token 挪进 HttpOnly Cookie。
 *
 * 失效识别、换牌、重放本身在 `@free-code/request` 的 `authenticateResponseInterceptor`；
 * 本文件只留策略：令牌存取、单飞（模块级 refreshPromise）、跨标签页协调、失败语义。
 */

export const ACCESS_TOKEN_KEY = 'token';
export const REFRESH_TOKEN_KEY = 'refresh_token';

/** 同标签页广播：storage 事件不触发在写入者自己身上，store 靠它同步 state.token */
export const AUTH_REFRESHED_EVENT = 'auth:refreshed';

const REFRESH_URL = '/auth/refresh';

/** 这些 URL 自己处理失效语义，永不触发刷新（见文件头 1.） */
const REFRESH_EXCLUDED_URLS = ['/auth/login', '/auth/logout', '/auth/exchange', REFRESH_URL];

/** 刷新请求必须带超时：单飞的 Promise 若永不 settle，所有并发请求会一起挂住 */
const REFRESH_TIMEOUT = 10_000;

/** 业务码 1002 = 缺少/过期认证信息（HTTP 200 + 非零 code，见 `authenticateResponseInterceptor`） */
const AUTH_EXPIRED_CODE = 1002;

const storage = (): Storage | null => (typeof localStorage !== 'undefined' ? localStorage : null);

export function getAccessToken(): string {
  return storage()?.getItem(ACCESS_TOKEN_KEY) || '';
}

export function getRefreshToken(): string {
  return storage()?.getItem(REFRESH_TOKEN_KEY) || '';
}

/**
 * 统一的 Authorization 头格式。请求拦截器（挂令牌）与刷新后的重放共用同一份，
 * 避免「重放用 Bearer、正常请求用别的拼法」这种两处各写一遍的漂移（invest-pro 的 `formatToken`）。
 */
export function formatAccessToken(token: string): string {
  return `Bearer ${token}`;
}

export function clearTokens(): void {
  const store = storage();
  store?.removeItem(ACCESS_TOKEN_KEY);
  store?.removeItem(REFRESH_TOKEN_KEY);
}

/** 只在真的变了才写：跨标签页互相同步时无脑写会造出 storage 事件回环 */
function writeTokens(token: string, refreshToken?: string): void {
  const store = storage();
  if (!store) return;
  if (token && store.getItem(ACCESS_TOKEN_KEY) !== token) store.setItem(ACCESS_TOKEN_KEY, token);
  if (refreshToken && store.getItem(REFRESH_TOKEN_KEY) !== refreshToken) store.setItem(REFRESH_TOKEN_KEY, refreshToken);
}

/** 刷新彻底失败、凭据已被清空时调用。默认 no-op —— 未登录后去哪由各端自己决定 */
type AuthExpiredHandler = () => void;
let onExpired: AuthExpiredHandler = () => undefined;

/**
 * 注册"登录已彻底失效"的回调（覆盖默认 no-op）。
 *
 * 目前**没有任何一端消费它**：admin 的路由守卫已覆盖跳登录；editor/renderer 要有 token 才谈得上
 * 刷新，而 F-1 未落地。特别地，**不给渲染器加"跳 admin 登录"**——渲染器承担对外分享轨，
 * 见到 1002 就把访客赶去登录会把分享页带坏（F-1 §1.3 踩过）。留接口，不留行为。
 */
export function onAuthExpired(handler: AuthExpiredHandler): void {
  onExpired = handler;
}

// ---------------------------------------------------------------- 跨标签页协调

let channel: BroadcastChannel | null = null;
try {
  channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('free-code:auth') : null;
} catch {
  channel = null; // 隐私模式等场景可能直接抛
}

/** 只通知本页（不转发），避免两个标签页互相广播成回环 */
function notifyLocal(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(AUTH_REFRESHED_EVENT));
}

/** 本页刚换完令牌：通知本页 + 广播给其它标签页 */
function notifyRefreshed(): void {
  notifyLocal();
  try {
    channel?.postMessage({ type: 'refreshed' });
  } catch {
    // 广播失败不影响本页（localStorage 已经是新值，storage 事件仍会到达其它标签页）
  }
}

if (typeof window !== 'undefined') {
  // storage 事件是跨标签页的主力：别的标签页写入 token/refresh_token 时本页收到
  window.addEventListener('storage', (event) => {
    if (event.key === ACCESS_TOKEN_KEY || event.key === REFRESH_TOKEN_KEY) notifyLocal();
  });
  if (channel) {
    channel.onmessage = (event) => {
      if ((event.data as { type?: string } | null)?.type === 'refreshed') notifyLocal();
    };
  }
}

// ---------------------------------------------------------------- 刷新本体

let refreshPromise: Promise<string> | null = null;

/**
 * 用当前 refresh token 换一对新令牌，返回新的 access token；失败时抛错。
 * `depth` 只用于"请求在途期间别的标签页刚换过牌"的一次重试，避免无界递归。
 */
async function doRefresh(bare: AxiosInstance, depth = 0): Promise<string> {
  const refreshTokenSeen = getRefreshToken();

  // 存量用户（F-1 之前拿到 token 的用户、或手工删过 refresh_token）：不发请求，直接按未登录处理。
  // 否则会出现"守卫反复拉 /auth/user，废 token 一直留在本地"。
  if (!refreshTokenSeen) {
    clearTokens();
    onExpired();
    throw new Error('未登录');
  }

  let body: ApiResponse<RefreshResult> | undefined;
  try {
    const response = await bare.post<ApiResponse<RefreshResult>>(REFRESH_URL, { refreshToken: refreshTokenSeen });
    body = response.data;
  } catch (error) {
    const status = axios.isAxiosError(error) ? error.response?.status : undefined;
    // 是否"服务端明确否定了这次刷新"：4xx 是（429 限流除外——那是"稍后再来"，不是"你凭据不行"）。
    // 网络错误（无 status）与 5xx 一律**不清凭据**，否则一次断网就把用户登出。
    const rejected = status !== undefined && status >= 400 && status < 500 && status !== 429;
    if (!rejected) throw error;
    clearTokens();
    onExpired();
    throw new Error('登录已失效');
  }

  // body 可能是非 JSON 的 200（代理配错时返回 HTML 页），所以整条链路都不能假设它有值
  const data = body?.code === 0 ? body.data : undefined;
  if (!data?.token) {
    // 唯一"看起来失败、其实不该失败"的情形：请求在途期间别的标签页刚换过牌，
    // 我带的 RT 已经作废。此时用最新的 RT 重试一次（跨标签页竞态，不是泄露）。
    const refreshTokenNow = getRefreshToken();
    if (depth === 0 && refreshTokenNow && refreshTokenNow !== refreshTokenSeen) return doRefresh(bare, depth + 1);
    // 不存在 / 已过期 / 已复用 / 已被登出广播 → 服务端一句话"登录已失效"，本地清干净
    clearTokens();
    onExpired();
    throw new Error(body?.message || '登录已失效');
  }

  writeTokens(data.token, data.refreshToken);
  notifyRefreshed();
  return data.token;
}

/** 单飞：并发调用共享同一次刷新（见文件头 2.） */
function refreshOnce(bare: AxiosInstance): Promise<string> {
  if (!refreshPromise) {
    refreshPromise = doRefresh(bare).finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

/**
 * 已挂过刷新的实例集合。
 *
 * 用 WeakSet 而不是模块级 boolean：boolean 是**全局**的，第一个调用的实例会永久占位，
 * 之后所有实例（本包的 pageApiClient、各 app 自建的 RequestClient）都静默拿不到刷新能力 ——
 * 而"谁先调用"取决于 import 求值顺序，出问题时毫无线索。
 */
const installedClients = new WeakSet<AxiosInstance>();

/**
 * 把刷新策略挂到请求客户端上（`platformRequest.ts` 的 `createPlatformRequestClient` 调用，
 * 各 app 与 store 共用同一份）。
 *
 * 机制（识别失效 → 排队换牌 → 重放一次）在 `@free-code/request` 的 `authenticateResponseInterceptor`，
 * 本文件只负责策略：令牌存哪、怎么换（单飞）、哪些 URL 不碰、彻底失效后通知谁。
 *
 * ⚠️ 必须挂在 `defaultResponseInterceptor` **之前**（调用点见各 app 的 `api/request.ts`）：
 * 解包之后业务码 1002 就没了，排在后面等于没有刷新。
 */
export function installAuthRefresh(client: RequestClient): void {
  const axiosInstance = client.instance;
  if (installedClients.has(axiosInstance)) return;
  installedClients.add(axiosInstance);

  // 刷新自己必须走裸实例：否则又会走进本文件的拦截器（refresh 虽在排除名单里，但重放逻辑
  // 不该被嵌套触发）。baseURL 直接取被包装实例的，保证只有一处真相。
  const bare = axios.create({ baseURL: axiosInstance.defaults.baseURL, timeout: REFRESH_TIMEOUT });

  const shouldRefresh = (url?: string): boolean =>
    !!url && !REFRESH_EXCLUDED_URLS.some((excluded) => url.includes(excluded));

  const { fulfilled, rejected } = authenticateResponseInterceptor({
    client,
    // 单飞留在本文件（模块级 refreshPromise）：同一页面里可能有多个客户端（pageApiClient + 各端
    // RequestClient），单飞必须是进程级的，不能每个客户端各换一次牌 —— 服务端会把第 2 次起的
    // 旋转判成令牌复用并吊销整个 family。拦截器负责的是**同一个客户端内**的排队。
    doRefreshToken: () => refreshOnce(bare),
    doReAuthenticate: () => onExpired(),
    formatToken: formatAccessToken,
    expiredCode: AUTH_EXPIRED_CODE,
    isRefreshExcluded: (url) => !shouldRefresh(url),
  });

  // 直接在实例上 use，而不是走 client.addResponseInterceptor —— 后者只能保证「同一实例内」的
  // 注册顺序，而这里依赖的是「先于 defaultResponseInterceptor」，由调用点保证（见上方注释）。
  axiosInstance.interceptors.response.use(fulfilled, rejected);
}
