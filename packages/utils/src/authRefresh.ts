import axios from 'axios';
import type { AxiosInstance } from 'axios';
import type { RequestClient } from '@free-code/request';
import { authenticateResponseInterceptor } from '@free-code/request';
import type { ApiResponse, RefreshResult } from '@free-code/types';

/**
 * F-3 刷新令牌策略：识别失效 → 单飞换牌 → 重放原请求。
 * 1002 双语义：排除名单（/auth/login、/auth/logout、/auth/exchange）里的 URL 永不刷新。
 * 单飞是硬要求：并发各自换牌会被判令牌复用，吊销整个 family。
 * 换牌与重放在 @free-code/request 的 authenticateResponseInterceptor，本文件只管策略。
 */

export const ACCESS_TOKEN_KEY = 'token';
export const REFRESH_TOKEN_KEY = 'refresh_token';

/** 同标签页广播：storage 事件不触发在写入者自己身上，store 靠它同步 state.token */
export const AUTH_REFRESHED_EVENT = 'auth:refreshed';

const REFRESH_URL = '/auth/refresh';

/** 这些 URL 自己处理失效语义，永不触发刷新 */
const REFRESH_EXCLUDED_URLS = ['/auth/login', '/auth/logout', '/auth/exchange', REFRESH_URL];

/** 刷新请求必须带超时：单飞的 Promise 若永不 settle，所有并发请求会一起挂住 */
const REFRESH_TIMEOUT = 10_000;

/** 业务码 1002 = 缺少/过期认证信息（HTTP 200 + 非零 code，见 `authenticateResponseInterceptor`） */
const AUTH_EXPIRED_CODE = 1002;

const storage = (): Storage | null => (typeof localStorage !== 'undefined' ? localStorage : null);

/**
 * 子应用运行时由父应用注入令牌：只从内存读，**不读写父应用 origin 的 localStorage**
 *（否则会和父应用 / 同域其它子应用的登录态互相覆盖）。
 */
type AccessTokenProvider = () => string;
let accessTokenProvider: AccessTokenProvider | null = null;
/** 子应用模式下换牌归父应用管：关掉本端的刷新，避免拿父应用 localStorage 的 RT 去换牌 */
let authRefreshEnabled = true;

export function configureAccessTokenProvider(provider: AccessTokenProvider | null): void {
  accessTokenProvider = provider;
}

export function configureAuthRefreshEnabled(enabled: boolean): void {
  authRefreshEnabled = enabled;
}

export function getAccessToken(): string {
  if (accessTokenProvider) {
    try {
      return accessTokenProvider() || '';
    } catch {
      return '';
    }
  }
  return storage()?.getItem(ACCESS_TOKEN_KEY) || '';
}

export function getRefreshToken(): string {
  return storage()?.getItem(REFRESH_TOKEN_KEY) || '';
}

/** Authorization 头格式：挂令牌与刷新重放共用同一份，避免两处拼法漂移。 */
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
 * 注册「登录已彻底失效」回调（默认 no-op）。目前无消费方，且渲染器不能跳登录，否则会带坏分享页。
 */
export function onAuthExpired(handler: AuthExpiredHandler): void {
  onExpired = handler;
}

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
    // 广播失败不影响本页，storage 事件仍会到达其它标签页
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

let refreshPromise: Promise<string> | null = null;

/** `depth` 只用于「在途期间别的标签页刚换过牌」的一次重试，避免无界递归。 */
async function doRefresh(bare: AxiosInstance, depth = 0): Promise<string> {
  const refreshTokenSeen = getRefreshToken();

  // 没有 refresh token（存量用户 / 手工删过）：不发请求，直接按未登录处理，避免废 token 留在本地。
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
    // 只有 4xx（429 除外）是服务端明确否定，清凭据；网络错误与 5xx 不清，否则一次断网就登出。
    const rejected = status !== undefined && status >= 400 && status < 500 && status !== 429;
    if (!rejected) throw error;
    clearTokens();
    onExpired();
    throw new Error('登录已失效');
  }

  // body 可能是非 JSON 的 200（代理配错返回 HTML），整条链路不能假设它有值
  const data = body?.code === 0 ? body.data : undefined;
  if (!data?.token) {
    // 在途期间别的标签页刚换过牌：用最新 RT 重试一次（跨标签页竞态，不是泄露）。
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

/** 单飞：并发调用共享同一次刷新 */
function refreshOnce(bare: AxiosInstance): Promise<string> {
  if (!authRefreshEnabled) {
    return Promise.reject(new Error('子应用登录态由父应用管理，不发起换牌'));
  }
  if (!refreshPromise) {
    refreshPromise = doRefresh(bare).finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

/** 已挂过刷新的实例集合：用 WeakSet 而非全局 boolean，否则先调用的实例永久占位、其余静默失效。 */
const installedClients = new WeakSet<AxiosInstance>();

/**
 * ⚠️ 必须挂在 `defaultResponseInterceptor` **之前**（调用点见各 app 的 `api/request.ts`）：
 * 解包之后业务码 1002 就没了，排在后面等于没有刷新。
 */
export function installAuthRefresh(client: RequestClient): void {
  const axiosInstance = client.instance;
  if (installedClients.has(axiosInstance)) return;
  installedClients.add(axiosInstance);

  // 刷新走裸实例，避免嵌套触发本文件的拦截器；baseURL 取被包装实例的，保证只有一处真相。
  const bare = axios.create({ baseURL: axiosInstance.defaults.baseURL, timeout: REFRESH_TIMEOUT });

  const shouldRefresh = (url?: string): boolean =>
    !!url && !REFRESH_EXCLUDED_URLS.some((excluded) => url.includes(excluded));

  const { fulfilled, rejected } = authenticateResponseInterceptor({
    client,
    // 单飞是进程级的（模块级 refreshPromise）：一个页面有多个客户端，各自换牌会被判成令牌复用；
    // 拦截器只负责同一客户端内的排队。
    doRefreshToken: () => refreshOnce(bare),
    doReAuthenticate: () => onExpired(),
    formatToken: formatAccessToken,
    expiredCode: AUTH_EXPIRED_CODE,
    isRefreshExcluded: (url) => !shouldRefresh(url),
  });

  // 直接在实例上 use：这里依赖「先于 defaultResponseInterceptor」，由调用点保证顺序。
  axiosInstance.interceptors.response.use(fulfilled, rejected);
}
