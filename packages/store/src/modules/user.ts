import { defineStore, type Pinia } from 'pinia';
import {
  ACCESS_TOKEN_KEY,
  AUTH_EXPIRED_EVENT,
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
 * 鉴权 HTTP 实现（各应用入口注入）：store 三端共用，不能 import 任一端 api。
 * login / fetchCurrentUser 返回信封，ticket 系返回 data 或 null。
 */
export interface UserAuthApi {
  login(username: string, password: string): Promise<ApiResponse<LoginResult>>;
  fetchCurrentUser(): Promise<ApiResponse<AuthUserResult>>;
  requestTicket(target: TicketTarget): Promise<TicketResult | null>;
  exchangeTicket(ticket: string): Promise<ExchangeResult | null>;
  logout(payload: { token?: string; refreshToken?: string }): Promise<unknown>;
}

let userAuthApi: UserAuthApi | null = null;

/** 注册鉴权实现，必须早于任何 store 动作（editor / renderer 在 bootstrapFromTicket 前调用） */
export function configureUserAuthApi(api: UserAuthApi): void {
  userAuthApi = api;
}

function requireUserAuthApi(): UserAuthApi {
  if (!userAuthApi) {
    throw new Error('[UserStore] 未注册鉴权接口：请在应用入口调用 configureUserAuthApi(...)');
  }
  return userAuthApi;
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
    /** 登录成功后写 token，再拉 /auth/user 取权限（login 不返回权限） */
    async login(username: string, password: string) {
      const response = await requireUserAuthApi().login(username, password);
      if (response.code !== 0) throw new Error(response.message);
      this.token = response.data.token;
      this.userInfo = response.data.user;
      this.permissions = [];
      localStorage.setItem(ACCESS_TOKEN_KEY, this.token);
      // refresh token 与 access token 并列落 localStorage（不用 HttpOnly Cookie）
      localStorage.setItem(REFRESH_TOKEN_KEY, response.data.refreshToken);
      try {
        const profile = await requireUserAuthApi().fetchCurrentUser();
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

    /** 申领一次性票据（F-1）；失败返回 null 不抛错，调用方降级为不带票据打开 */
    async requestTicket(target: TicketTarget): Promise<string | null> {
      try {
        const result = await requireUserAuthApi().requestTicket(target);
        return result?.ticket ? result.ticket : null;
      } catch {
        return null;
      }
    },

    /**
     * 票据兑换登录态：必须同时落 access token 与 refresh token（缺 RT 会在 15 分钟后
     * 静默掉线）。**不能复用 fetchUserInfo()** —— 它失败会 logout，把刚兑换的 token 一起销毁。
     * 永不抛错，失败当未登录。
     */
    async exchangeTicket(ticket: string): Promise<boolean> {
      try {
        const result = await requireUserAuthApi().exchangeTicket(ticket);
        if (!result?.token) return false;
        this.token = result.token;
        this.userInfo = result.user;
        this.permissions = [];
        localStorage.setItem(ACCESS_TOKEN_KEY, this.token);
        // 契约 §5.3 要求兑换响应必带 refreshToken（「与 login 同形」现在是四件套）。
        // 真缺了就别写 —— `setItem(k, undefined)` 存进 localStorage 的是字符串 "undefined"，
        // 之后带着它去刷新会得到一个看不出根因的失败。
        if (result.refreshToken) localStorage.setItem(REFRESH_TOKEN_KEY, result.refreshToken);
        else console.warn('[F-1] /auth/exchange 未返回 refreshToken，本次会话没有续期能力');
        try {
          const profile = await requireUserAuthApi().fetchCurrentUser();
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
      const response = await requireUserAuthApi().fetchCurrentUser();
      if (response.code !== 0) {
        this.logout();
        throw new Error(response.message);
      }
      this.userInfo = response.data.user;
      this.permissions = response.data.permissions;
      return response.data;
    },

    /** 只清本端登录态，不发登出请求：token 已失效时再发一次只会又吃一个 401 */
    clearSession() {
      this.token = '';
      this.userInfo = null;
      this.permissions = [];
      clearTokens();
    },

    logout() {
      // **先读** refresh token 再清空：access token 往往已经过期（这正是用户点"退出登录"的常见时机），
      // 服务端靠 refresh token 才能定位用户、发出"用户级广播"（F-3 §二）。
      const refreshToken = getRefreshToken();
      const token = this.token || getAccessToken();
      if (token || refreshToken) {
        // token 显式交给实现方：各端 requestClient 的请求拦截器在微任务里才执行，
        // 等它跑到时这里的 localStorage 已被下面的 clearTokens 清空，见 authRefresh 的说明。
        // 未注册实现（理论上不该发生）时静默跳过，本地凭据照常清。
        void userAuthApi?.logout({ token, refreshToken }).catch(() => undefined);
      }
      this.clearSession();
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
 * 票据只能兑换一次：记下本标签页已兑换的票据，重进（刷新 / 父应用重载 iframe）时 URL 里可能
 * 还带着同一张票，这时沿用现有登录态即可，不必再打一次必然 1002 的兑换。
 */
const CONSUMED_TICKET_KEY = 'free-code:consumed-ticket:v1';

function readConsumedTicket(): string {
  try {
    return typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(CONSUMED_TICKET_KEY) || '' : '';
  } catch {
    return '';
  }
}

function rememberConsumedTicket(ticket: string): void {
  try {
    if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(CONSUMED_TICKET_KEY, ticket);
  } catch {
    // 隐私模式 / 存储被禁用：只失去「刷新不重兑」这层优化，本次登录照常
  }
}

/**
 * F-1 启动引导：读 URL fragment 票据 → 兑换 → 抹掉 hash。
 * 必须在 app.mount() 之前 await（首屏请求需要凭证）；永不抛错，无票据即空操作。
 * `ticket` 由应用入口第一条 import 的 `bootTicket` 提前捕获（必须早于 vue-router 创建 history）。
 */
export async function bootstrapFromTicket(pinia?: Pinia, ticket?: string): Promise<void> {
  // 兜底：调用方没提前捕获时仍按旧路径读+抹（同步动作，必须发生在第一个 await 之前）
  const bootTicket = ticket ?? takeTicketFromHash();
  if (!bootTicket) return;
  const userStore = useUserStore(pinia);
  if (userStore.isLogin && readConsumedTicket() === bootTicket) return;
  // exchangeTicket 自身永不抛错（失败即 false）；两种结果都照常启动
  const exchanged = await userStore.exchangeTicket(bootTicket);
  if (exchanged) rememberConsumedTicket(bootTicket);
}

/**
 * 拦截器刷新令牌后只写了 localStorage（storage 事件不会回到写入者自身），
 * 这里把 state.token 同步到最新。回调里才取 store，此时 pinia 必然已激活。
 */
if (typeof window !== 'undefined') {
  window.addEventListener(AUTH_REFRESHED_EVENT, () => {
    try {
      const userStore = useUserStore();
      const token = getAccessToken();
      userStore.token = token;
      // 别的标签页登出 / 过期清空了令牌：本页顶栏也不能继续挂着旧用户
      if (!token) {
        userStore.userInfo = null;
        userStore.permissions = [];
      }
    } catch {
      // 无活跃 pinia，忽略
    }
  });

  // 登录已彻底失效（凭据已清）：三端共用同一份清理，各端 UI 处理器各自决定跳转
  window.addEventListener(AUTH_EXPIRED_EVENT, () => {
    try {
      useUserStore().clearSession();
    } catch {
      // 无活跃 pinia，忽略
    }
  });
}
