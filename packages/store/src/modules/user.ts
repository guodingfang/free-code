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
  /** 按钮权限码（sys_menu.type=button）：菜单权限不放在这里，按钮显隐也不能用 permissions */
  actionPermissions: string[];
}

/**
 * 鉴权 HTTP 由各应用入口注入；store 三端共用，不能 import 任一端 api。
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
      actionPermissions: [],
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
      this.actionPermissions = [];
      localStorage.setItem(ACCESS_TOKEN_KEY, this.token);
      // refresh token 与 access token 并列落 localStorage（不用 HttpOnly Cookie）
      localStorage.setItem(REFRESH_TOKEN_KEY, response.data.refreshToken);
      try {
        const profile = await requireUserAuthApi().fetchCurrentUser();
        if (profile.code !== 0) throw new Error(profile.message);
        this.userInfo = profile.data.user;
        this.permissions = profile.data.permissions;
        this.actionPermissions = profile.data.actionPermissions ?? [];
      } catch (error) {
        // 登录成功但取权限失败 → 视为登录失败，避免空权限重建出空菜单
        this.logout();
        throw error instanceof Error ? error : new Error('获取用户权限失败');
      }
      return {
        token: this.token,
        userInfo: this.userInfo,
        permissions: this.permissions,
        actionPermissions: this.actionPermissions,
      };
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

    /** 必须同时落 access + refresh token（缺 RT 15 分钟后静默掉线）；不能复用 fetchUserInfo（失败会 logout）。 */
    async exchangeTicket(ticket: string): Promise<boolean> {
      try {
        const result = await requireUserAuthApi().exchangeTicket(ticket);
        if (!result?.token) return false;
        this.token = result.token;
        this.userInfo = result.user;
        this.permissions = [];
        this.actionPermissions = [];
        localStorage.setItem(ACCESS_TOKEN_KEY, this.token);
        // 缺 refreshToken 就别写：`setItem(k, undefined)` 会存进字符串 "undefined"。
        if (result.refreshToken) localStorage.setItem(REFRESH_TOKEN_KEY, result.refreshToken);
        else console.warn('[F-1] /auth/exchange 未返回 refreshToken，本次会话没有续期能力');
        try {
          const profile = await requireUserAuthApi().fetchCurrentUser();
          if (profile.code === 0) {
            this.userInfo = profile.data.user;
            this.permissions = profile.data.permissions;
            this.actionPermissions = profile.data.actionPermissions ?? [];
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
      this.actionPermissions = response.data.actionPermissions ?? [];
      return response.data;
    },

    /** 只清本端登录态，不发登出请求：token 已失效时再发一次只会又吃一个 401 */
    clearSession() {
      this.token = '';
      this.userInfo = null;
      this.permissions = [];
      this.actionPermissions = [];
      clearTokens();
    },

    logout() {
      // **先读** refresh token 再清空：access token 往往已经过期（这正是用户点"退出登录"的常见时机），
      // 服务端靠 refresh token 才能定位用户、发出"用户级广播"（F-3 §二）。
      const refreshToken = getRefreshToken();
      const token = this.token || getAccessToken();
      if (token || refreshToken) {
        // token 显式交给实现方：拦截器在微任务执行，那时 localStorage 已被 clearTokens 清空。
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

    /** 按钮权限判定：只认 actionPermissions（精确匹配），不要拿菜单 permissions 兼做按钮判断 */
    hasActionPermission(code?: string) {
      if (!code) return true;
      return this.actionPermissions.includes('*') || this.actionPermissions.includes(code);
    },
  },
});

/**
 * 票据只能兑换一次：本标签页已兑换过就沿用登录态，避免必然 1002 的二次兑换。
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
 * 启动引导：读 fragment 票据 → 兑换 → 抹 hash；必须在 mount 前 await，永不抛错。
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
 * 拦截器刷新令牌只写 localStorage（storage 事件不回自身），这里把 state.token 同步到最新。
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
        userStore.actionPermissions = [];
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
