import { defineStore } from 'pinia';
import HttpClient from '@free-code/utils/axios';
import type { ApiResponse, LoginResult, UserInfo } from '@free-code/types';

interface UserState {
  token: string;
  userInfo: UserInfo | null;
  permissions: string[];
}

/** auth 请求内联在此（store 自包含，不依赖任何业务 api 包；mock-server 通过各 app vite proxy 暴露 /api） */
async function loginRequest(username: string, password: string): Promise<ApiResponse<LoginResult>> {
  const res = await HttpClient.post<ApiResponse<LoginResult>>('/auth/login', { username, password });
  return res.data;
}

async function currentUserRequest(): Promise<ApiResponse<LoginResult>> {
  const res = await HttpClient.get<ApiResponse<LoginResult>>('/auth/me');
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
    /** 登录成功即写 token 到 localStorage */
    async login(username: string, password: string) {
      const res = await loginRequest(username, password);
      if (res.code !== 0) throw new Error(res.message);
      this.token = res.data.token;
      this.userInfo = res.data.userInfo;
      this.permissions = res.data.permissions;
      localStorage.setItem('token', this.token);
      return res.data;
    },

    /** 刷新页面后按 token 反查用户信息；失效则登出 */
    async fetchUserInfo() {
      if (!this.token) return null;
      const res = await currentUserRequest();
      if (res.code !== 0) {
        this.logout();
        throw new Error(res.message);
      }
      this.userInfo = res.data.userInfo;
      this.permissions = res.data.permissions;
      return res.data;
    },

    logout() {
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
