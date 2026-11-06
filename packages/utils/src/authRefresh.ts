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

/** 登录已彻底失效（凭据已清）：store 清登录态，admin / editor 各自跳登录或弹确认 */
export const AUTH_EXPIRED_EVENT = 'auth:expired';

const REFRESH_URL = '/auth/refresh';

/** 这些 URL 自己处理失效语义，永不触发刷新 */
const REFRESH_EXCLUDED_URLS = ['/auth/login', '/auth/logout', '/auth/exchange', REFRESH_URL];

/** 换牌排除与错误静默共用同一份名单，避免两处判断漂移 */
function isRefreshExcludedUrl(url?: string): boolean {
  return !!url && REFRESH_EXCLUDED_URLS.some((excluded) => url.includes(excluded));
}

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

/** 登录已彻底失效（凭据已清）的原因，供各端区分提示文案 */
export type AuthExpiredReason = 'refresh-rejected' | 'refresh-unusable' | 'replay-expired';

export interface AuthExpiredDetail {
  reason: AuthExpiredReason;
  /** true = 由其它标签页的广播触发：本页只同步 UI，不再广播，防回环 */
  crossTab: boolean;
}

export type AuthExpiredHandler = (detail: AuthExpiredDetail) => void;

const expiredHandlers = new Set<AuthExpiredHandler>();

/**
 * 注册「登录已彻底失效」回调，返回注销函数。多端共用一份实现：
 * admin 跳登录页、editor 弹确认；渲染器不注册，保留公开页语义。
 */
export function onAuthExpired(handler: AuthExpiredHandler): () => void {
  expiredHandlers.add(handler);
  return () => {
    expiredHandlers.delete(handler);
  };
}

/** 只通知本页（不转发）：换牌成功与登录失效各有自己的事件 */
function notifyExpiredLocal(detail: AuthExpiredDetail): void {
  expiredHandlers.forEach((handler) => {
    try {
      handler(detail);
    } catch {
      // UI 回调异常不能打断换牌失败链路
    }
  });
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(AUTH_EXPIRED_EVENT, { detail }));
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

/** 本地是否还有凭据：过期通知的去重闩 —— 已经清空过就不再重复打扰 */
function hasCredentials(): boolean {
  return !!getAccessToken() || !!getRefreshToken();
}

/**
 * 登录彻底失效：先判断是否还有凭据（并发失败、用户关掉提示后的再次失败都不再通知），
 * 再清空并通知本页与其它标签页。失败分类由调用方决定，这里不碰网络错误。
 */
function expireSession(reason: AuthExpiredReason): void {
  const hadCredentials = hasCredentials();
  clearTokens();
  if (!hadCredentials) return;
  notifyExpiredLocal({ reason, crossTab: false });
  try {
    channel?.postMessage({ type: 'expired', reason });
  } catch {
    // 广播失败不影响本页，storage 事件仍会把清空结果带到其它标签页
  }
}

/**
 * 错误提示层用：凭据已清 + 1002/401 的报错不再逐条弹「登录已过期」，
 * 由全局过期处理器统一收尾。没有注册处理器（renderer / 子应用）时一律返回 false。
 */
export function shouldSilenceAuthExpiredError(error: unknown): boolean {
  if (expiredHandlers.size === 0) return false;
  if (hasCredentials()) return false;

  const failure = error as
    | {
        config?: { url?: string };
        data?: unknown;
        response?: { status?: number; data?: unknown; config?: { url?: string } };
      }
    | undefined;
  const url = failure?.response?.config?.url ?? failure?.config?.url;
  if (isRefreshExcludedUrl(url)) return false;
  if (failure?.response?.status === 401) return true;

  const code = ((failure?.response?.data ?? failure?.data) as { code?: unknown } | null | undefined)?.code;
  return code === AUTH_EXPIRED_CODE || code === String(AUTH_EXPIRED_CODE);
}

if (typeof window !== 'undefined') {
  // storage 事件是跨标签页的主力：别的标签页写入 token/refresh_token 时本页收到
  window.addEventListener('storage', (event) => {
    if (event.key === ACCESS_TOKEN_KEY || event.key === REFRESH_TOKEN_KEY) notifyLocal();
  });
  if (channel) {
    channel.onmessage = (event) => {
      const data = event.data as { type?: string; reason?: AuthExpiredReason } | null;
      if (data?.type === 'refreshed') notifyLocal();
      if (data?.type !== 'expired') return;
      // localStorage 同源共享：发送页已清空，本页多半也已无凭据。
      // 还有凭据只可能是这条广播过时（别的标签页刚重新登录），忽略。
      if (hasCredentials()) return;
      notifyExpiredLocal({ reason: data.reason ?? 'refresh-unusable', crossTab: true });
    };
  }
}

let refreshPromise: Promise<string> | null = null;

/** `depth` 只用于「在途期间别的标签页刚换过牌」的一次重试，避免无界递归。 */
async function doRefresh(bare: AxiosInstance, depth = 0): Promise<string> {
  const refreshTokenSeen = getRefreshToken();

  // 没有 refresh token（存量用户 / 手工删过）：不发请求，直接按未登录处理，避免废 token 留在本地。
  if (!refreshTokenSeen) {
    expireSession('refresh-unusable');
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
    expireSession('refresh-rejected');
    // lib 停在 ES2020，ErrorOptions 不可用：手动挂 cause，保留原始失败现场
    const expiredError = new Error('登录已失效') as Error & { cause?: unknown };
    expiredError.cause = error;
    throw expiredError;
  }

  // body 可能是非 JSON 的 200（代理配错返回 HTML），整条链路不能假设它有值
  const data = body?.code === 0 ? body.data : undefined;
  if (!data?.token) {
    // 在途期间别的标签页刚换过牌：用最新 RT 重试一次（跨标签页竞态，不是泄露）。
    const refreshTokenNow = getRefreshToken();
    if (depth === 0 && refreshTokenNow && refreshTokenNow !== refreshTokenSeen) return doRefresh(bare, depth + 1);
    // 不存在 / 已过期 / 已复用 / 已被登出广播 → 服务端一句话"登录已失效"，本地清干净
    expireSession('refresh-unusable');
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
  // 重放也必须走无拦截器实例：client.instance 会跑完整条响应链，把已解包的数据当成响应对象
  // 交回原请求链，解包拦截器解构 config 时抛 TypeError —— 换牌成功反而弹一条「内部服务器错误」。
  const replayClient = axios.create({ baseURL: axiosInstance.defaults.baseURL });

  const { fulfilled, rejected } = authenticateResponseInterceptor({
    client,
    // 单飞是进程级的（模块级 refreshPromise）：一个页面有多个客户端，各自换牌会被判成令牌复用；
    // 拦截器只负责同一客户端内的排队。
    doRefreshToken: () => refreshOnce(bare),
    doReAuthenticate: () => expireSession('replay-expired'),
    formatToken: formatAccessToken,
    expiredCode: AUTH_EXPIRED_CODE,
    isRefreshExcluded: isRefreshExcludedUrl,
    // 请求带的是旧令牌（发出后别的请求 / 标签页已换牌）时直接重放，别再拿已轮换的 RT 去换
    getCurrentToken: getAccessToken,
    // 重放只取原始响应，交给本链路后面的解包与错误提示处理一次
    replayRequest: (config) => replayClient.request(config),
  });

  // 直接在实例上 use：这里依赖「先于 defaultResponseInterceptor」，由调用点保证顺序。
  axiosInstance.interceptors.response.use(fulfilled, rejected);
}
