import { useUserStore } from '@free-code/store';
import { store } from '@/store';

/** 登录态/权限工具 —— 薄适配层，委托 @free-code/store 的 useUserStore（token 存 localStorage 'token'，刷新自动恢复）。 */

export interface DataInfo<T> {
  accessToken: string;
  expires: T;
  refreshToken: string;
  avatar?: string;
  username?: string;
  nickname?: string;
  roles?: Array<string>;
  permissions?: Array<string>;
}

export const userKey = 'user-info';
export const TokenKey = 'authorized-token';
export const multipleTabsKey = 'multiple-tabs';

export function getToken(): string {
  return useUserStore(store).token;
}

/** 兼容对象入参；走 useUserStore 的 login 会自行持久化，这里保留仅为兼容既有调用方 */
export function setToken(data: string | { accessToken: string }): void {
  const token = typeof data === 'string' ? data : data?.accessToken;
  if (!token) return;
  const userStore = useUserStore(store);
  userStore.token = token;
  localStorage.setItem('token', token);
}

/** 删除 token 与用户信息（委托 @free-code/store 登出） */
export function removeToken() {
  useUserStore(store).logout();
}

export const formatToken = (token: string): string => {
  return 'Bearer ' + token;
};

/**
 * 后端 `RequirePerm` 只读 Redis 权限缓存（TTL 2h，登录 / `/auth/user` 才刷新），
 * 挂机超过这个时长后按钮权限可能已经过期：路由守卫按它决定是否静默重拉用户信息。
 */
export const USER_INFO_TTL_MS = 30 * 60 * 1000;
const USER_INFO_FETCHED_AT_KEY = 'free-code:user-info-fetched-at';

function readFetchedAt(): number {
  try {
    return Number(sessionStorage.getItem(USER_INFO_FETCHED_AT_KEY)) || 0;
  } catch {
    return 0;
  }
}

export function markUserInfoFetched(): void {
  try {
    sessionStorage.setItem(USER_INFO_FETCHED_AT_KEY, String(Date.now()));
  } catch {
    /* 隐私模式 / 存储被禁用：退化成每次导航都判为过期，不影响正确性 */
  }
}

export function isUserInfoStale(): boolean {
  const fetchedAt = readFetchedAt();
  return !fetchedAt || Date.now() - fetchedAt > USER_INFO_TTL_MS;
}

/** 是否有按钮级别的权限（委托 @free-code/store.hasPermission，支持 `*` 与点分前缀） */
export const hasPerms = (value: string | Array<string>): boolean => {
  if (!value) return false;
  const userStore = useUserStore(store);
  return Array.isArray(value)
    ? value.every((permission) => userStore.hasPermission(permission))
    : userStore.hasPermission(value);
};
