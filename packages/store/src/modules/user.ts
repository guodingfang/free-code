import { defineStore } from 'pinia';
import HttpClient from '@free-code/utils/axios';
import type { ApiResponse, AuthUserResult, LoginResult, UserInfo } from '@free-code/types';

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
  const res = await HttpClient.post<ApiResponse<LoginResult>>('/auth/login', { username, password });
  return res.data;
}

async function currentUserRequest(): Promise<ApiResponse<AuthUserResult>> {
  const res = await HttpClient.get<ApiResponse<AuthUserResult>>('/auth/user');
  return res.data;
}

export const useUserStore = defineStore('user', {
  state: (): UserState => {
    return {
      token: typeof localStorage !== 'undefined' ? localStorage.getItem('token') || '' : '',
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
      const res = await loginRequest(username, password);
      if (res.code !== 0) throw new Error(res.message);
      this.token = res.data.token;
      this.userInfo = res.data.user;
      this.permissions = [];
      localStorage.setItem('token', this.token);
      try {
        const profile = await currentUserRequest();
        if (profile.code !== 0) throw new Error(profile.message);
        this.userInfo = profile.data.user;
        this.permissions = profile.data.permissions;
      } catch (e) {
        // 登录成功但取权限失败 → 视为登录失败，避免空权限重建出空菜单
        this.logout();
        throw e instanceof Error ? e : new Error('获取用户权限失败');
      }
      return { token: this.token, userInfo: this.userInfo, permissions: this.permissions };
    },

    /** 刷新页面后按 token 反查用户信息；失效则登出 */
    async fetchUserInfo() {
      if (!this.token) return null;
      const res = await currentUserRequest();
      if (res.code !== 0) {
        this.logout();
        throw new Error(res.message);
      }
      this.userInfo = res.data.user;
      this.permissions = res.data.permissions;
      return res.data;
    },

    logout() {
      // 通知服务端拉黑 jti（best-effort；须在清空 token 前携带当前 Authorization 头发送）
      if (this.token) {
        HttpClient.post('/auth/logout').catch(() => undefined);
      }
      this.token = '';
      this.userInfo = null;
      this.permissions = [];
      localStorage.removeItem('token');
    },

    /** 权限判定：无 code → true；支持 '*' 与点分前缀（pages 覆盖 pages.trash） */
    hasPermission(code?: string) {
      if (!code) return true;
      if (this.permissions.includes('*')) return true;
      return this.permissions.some((p) => p === code || code.startsWith(p + '.'));
    },
  },
});
