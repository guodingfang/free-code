import { defineStore, type Pinia } from 'pinia';
import HttpClient from '@free-code/utils/axios';
import {
  ACCESS_TOKEN_KEY,
  AUTH_REFRESHED_EVENT,
  REFRESH_TOKEN_KEY,
  clearTokens,
  getAccessToken,
  getRefreshToken,
} from '@free-code/utils/authRefresh';
import { takeTicketFromHash } from '@free-code/utils/authTicket';
import type {
  ApiResponse,
  AuthUserResult,
  ExchangeResult,
  LoginResult,
  TicketResult,
  TicketTarget,
  UserInfo,
} from '@free-code/types';

interface UserState {
  token: string;
  userInfo: UserInfo | null;
  permissions: string[];
}

/**
 * auth 请求内联在此（store 自包含，不依赖任何业务 api 包）。
 * 契约对齐 docs/SpringCloud后端服务设计文档.md §4.2：
 * login → { token, user }（不含 permissions）；GET /auth/user → { user, permissions }。
 */
async function loginRequest(username: string, password: string): Promise<ApiResponse<LoginResult>> {
  const response = await HttpClient.post<ApiResponse<LoginResult>>('/auth/login', { username, password });
  return response.data;
}

async function currentUserRequest(): Promise<ApiResponse<AuthUserResult>> {
  const response = await HttpClient.get<ApiResponse<AuthUserResult>>('/auth/user');
  return response.data;
}

/**
 * 申领一次性票据（F-1，见 docs/F1票据登录态实施方案.md §3.1）。**需登录态**：
 * access token 过期时由 axios 拦截器先刷新再重放这次请求（`/auth/ticket` 不在排除名单里）。
 */
async function requestTicketRequest(target: TicketTarget): Promise<ApiResponse<TicketResult>> {
  const response = await HttpClient.post<ApiResponse<TicketResult>>('/auth/ticket', { target });
  return response.data;
}

/**
 * 兑换的超时上限（ms）。**不能省**：bootstrapFromTicket 在 `mount()` 之前 await 它，
 * 而 `HttpClient` 没配全局超时——后端挂起（网关黑洞、DNS 卡住）会把挂载永久卡住，
 * 用户看到的是一片白屏，且无从判断发生了什么。超时后按"兑换失败"降级为未登录启动（§7）。
 */
const EXCHANGE_TIMEOUT_MS = 5000;

/** 用票据换一对令牌。白名单接口，响应与 login 同形（它的 1002 表示"别刷新，照常启动"） */
async function exchangeTicketRequest(ticket: string): Promise<ApiResponse<ExchangeResult>> {
  const response = await HttpClient.post<ApiResponse<ExchangeResult>>(
    '/auth/exchange',
    { ticket },
    { timeout: EXCHANGE_TIMEOUT_MS },
  );
  return response.data;
}

export const useUserStore = defineStore('user', {
  state: (): UserState => {
    return {
      token: getAccessToken(),
      userInfo: null,
      permissions: [],
    };
  },
  getters: {
    name: (state) => state.userInfo?.nickname || state.userInfo?.username || (state.token ? '已登录' : '未登录'),
    isLogin: (state) => !!state.token,
  },
  actions: {
    /** 登录成功即写 token 到 localStorage；随后拉 /auth/user 取得 permissions（login 不返回权限） */
    async login(username: string, password: string) {
      const response = await loginRequest(username, password);
      if (response.code !== 0) throw new Error(response.message);
      this.token = response.data.token;
      this.userInfo = response.data.user;
      this.permissions = [];
      localStorage.setItem(ACCESS_TOKEN_KEY, this.token);
      // refresh token 与 access token 并列落 localStorage（F-3 决策：不用 HttpOnly Cookie）
      localStorage.setItem(REFRESH_TOKEN_KEY, response.data.refreshToken);
      try {
        const profile = await currentUserRequest();
        if (profile.code !== 0) throw new Error(profile.message);
        this.userInfo = profile.data.user;
        this.permissions = profile.data.permissions;
      } catch (error) {
        // 登录成功但取权限失败 → 视为登录失败，避免空权限重建出空菜单
        this.logout();
        throw error instanceof Error ? error : new Error('获取用户权限失败');
      }
      return { token: this.token, userInfo: this.userInfo, permissions: this.permissions };
    },

    /**
     * 申领一次性票据（F-1）：admin / editor 打开目标应用前调用。
     * 失败返回 null（**不抛**），由调用方降级为不带票据打开 —— 见 authTicket.ts 的 openWithTicket。
     */
    async requestTicket(target: TicketTarget): Promise<string | null> {
      try {
        const response = await requestTicketRequest(target);
        return response.code === 0 && response.data?.ticket ? response.data.ticket : null;
      } catch {
        return null;
      }
    },

    /**
     * 票据兑换登录态（F-1 §4.1）：**必须同时落 access token 与 refresh token**。
     * 只落 token 的话，F-3 那条"本地没有 RT 就直接清凭据"的分支会让 editor
     * 15 分钟后静默掉线且无法自愈 —— 比不做续期更糟。
     *
     * **刻意不复用 `fetchUserInfo()`**：它失败会 `logout()`（拉黑 jti + 清 localStorage），
     * 在这里会把刚兑换来的 token 一起销毁。权限获取必须走失败即忽略的旁路。
     *
     * 永不抛错：兑换失败（过期 / 已用过 / 后端不可用）一律当作未登录，由调用方照常启动。
     */
    async exchangeTicket(ticket: string): Promise<boolean> {
      try {
        const response = await exchangeTicketRequest(ticket);
        if (response.code !== 0 || !response.data?.token) return false;
        this.token = response.data.token;
        this.userInfo = response.data.user;
        this.permissions = [];
        localStorage.setItem(ACCESS_TOKEN_KEY, this.token);
        // 契约 §5.3 要求兑换响应必带 refreshToken（「与 login 同形」现在是四件套）。
        // 真缺了就别写 —— `setItem(k, undefined)` 存进 localStorage 的是字符串 "undefined"，
        // 之后带着它去刷新会得到一个看不出根因的失败。
        if (response.data.refreshToken) localStorage.setItem(REFRESH_TOKEN_KEY, response.data.refreshToken);
        else console.warn('[F-1] /auth/exchange 未返回 refreshToken，本次会话没有续期能力');
        try {
          const profile = await currentUserRequest();
          if (profile.code === 0) {
            this.userInfo = profile.data.user;
            this.permissions = profile.data.permissions;
          }
        } catch {
          // best-effort：取不到权限不影响已落盘的 token
        }
        return true;
      } catch {
        return false;
      }
    },

    /** 刷新页面后按 token 反查用户信息；失效则登出 */
    async fetchUserInfo() {
      if (!this.token) return null;
      const response = await currentUserRequest();
      if (response.code !== 0) {
        this.logout();
        throw new Error(response.message);
      }
      this.userInfo = response.data.user;
      this.permissions = response.data.permissions;
      return response.data;
    },

    logout() {
      // **先读** refresh token 再清空：access token 往往已经过期（这正是用户点"退出登录"的常见时机），
      // 服务端靠 refresh token 才能定位用户、发出"用户级广播"（F-3 §二）。
      const refreshToken = getRefreshToken();
      const token = this.token || getAccessToken();
      if (token || refreshToken) {
        // 显式带 Authorization：请求拦截器在微任务里才执行，那时 localStorage 已被清空，
        // 它见 token 为空**不会**再补请求头 —— 不加这个头，登出请求会变成匿名的。
        HttpClient.post(
          '/auth/logout',
          { refreshToken },
          token ? { headers: { authorization: 'Bearer ' + token } } : undefined,
        ).catch(() => undefined);
      }
      this.token = '';
      this.userInfo = null;
      this.permissions = [];
      clearTokens();
    },

    /** 权限判定：无 code → true；支持 '*' 与点分前缀（pages 覆盖 pages.trash） */
    hasPermission(code?: string) {
      if (!code) return true;
      if (this.permissions.includes('*')) return true;
      return this.permissions.some((permission) => permission === code || code.startsWith(permission + '.'));
    },
  },
});

/**
 * F-1 启动引导：读 URL fragment 里的票据 → 兑换 → 抹掉 hash。
 *
 * editor / renderer 的 `main.ts` 必须在 `app.mount()` **之前** await 它（F1 §5.2）：
 * 首屏请求（editor 的 `getPage` / `fetchConfigs`）必须晚于 token 落盘，否则它们没有凭证。
 *
 * **永不抛错**，且没有票据时是空操作 —— 直连网址、对外分享态、票据过期、兑换接口不可用，
 * 都必须照常启动，不能把用户挡在白屏前（F1 §7）。`pinia` 是给"还没 mount、
 * store 取不到活跃实例"的引导场景用的，普通组件里不必传。
 */
/**
 * F-1 启动引导：读 URL fragment 里的票据 → 兑换 → 抹掉 hash。
 *
 * editor / renderer 的 `main.ts` 必须在 `app.mount()` **之前** await 它（F1 §5.2）：
 * 首屏请求（editor 的 `getPage` / `fetchConfigs`）必须晚于 token 落盘，否则它们没有凭证。
 *
 * **永不抛错**，且没有票据时是空操作 —— 直连网址、对外分享态、票据过期、兑换接口不可用，
 * 都必须照常启动，不能把用户挡在白屏前（F1 §7）。`pinia` 是给"还没 mount、
 * store 取不到活跃实例"的引导场景用的，普通组件里不必传。
 */
export async function bootstrapFromTicket(pinia?: Pinia): Promise<void> {
  // 读+抹是一个同步动作，且必须在这里（第一个 await 之前）完成：晚一步，
  // vue-router 的首次导航就已经把 fragment 换成干净地址了，见 takeTicketFromHash 的注释。
  const ticket = takeTicketFromHash();
  if (!ticket) return;
  // exchangeTicket 自身永不抛错（失败即 false）；这里不接它的返回值，两种结果都照常启动
  await useUserStore(pinia).exchangeTicket(ticket);
}

/**
 * axios 拦截器刷新令牌后只写了 localStorage（`storage` 事件不触发在写入者自己身上），
 * store 里的 `state.token` 会停在旧值 → 模块级订阅，把 state 同步到最新。
 * 在回调里才取 store：那时 pinia 必然已激活；应用被 HMR 拆掉时兜住异常，
 * 避免监听器抛错打断同事件上的其它监听器。
 */
if (typeof window !== 'undefined') {
  window.addEventListener(AUTH_REFRESHED_EVENT, () => {
    try {
      useUserStore().token = getAccessToken();
    } catch {
      // 无活跃 pinia，忽略
    }
  });
}
