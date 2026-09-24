import { useUserStore } from "@free-code/store";
import { store } from "@/store";

/**
 * 登录态/权限工具 —— 薄适配层，委托 @free-code/store 的 useUserStore：
 * - token 存 localStorage 'token'（useUserStore 初始化即读，刷新自动恢复登录态）
 * - 权限码存 permissions（支持 `*` 与点分前缀）
 * 切换真实后端时无需改动此处，直接替换 @free-code/store 的 auth 请求即可。
 */

export interface DataInfo<T> {
  /** token */
  accessToken: string;
  /** `accessToken`的过期时间（时间戳） */
  expires: T;
  /** 用于调用刷新accessToken的接口时所需的token */
  refreshToken: string;
  /** 头像 */
  avatar?: string;
  /** 用户名 */
  username?: string;
  /** 昵称 */
  nickname?: string;
  /** 当前登录用户的角色 */
  roles?: Array<string>;
  /** 当前登录用户的按钮级别权限 */
  permissions?: Array<string>;
}

export const userKey = "user-info";
export const TokenKey = "authorized-token";
export const multipleTabsKey = "multiple-tabs";

/** 获取`token`（当前登录用户的 token 字符串） */
export function getToken(): string {
  return useUserStore(store).token;
}

/**
 * @description 设置`token`（兼容对象入参；走 useUserStore 的 login 会自行持久化，
 * 这里保留仅为兼容既有调用方：直接写入 token）
 */
export function setToken(data: string | { accessToken: string }): void {
  const token = typeof data === "string" ? data : data?.accessToken;
  if (!token) return;
  const userStore = useUserStore(store);
  userStore.token = token;
  localStorage.setItem("token", token);
}

/** 删除`token`以及用户信息（委托 @free-code/store 登出） */
export function removeToken() {
  useUserStore(store).logout();
}

/** 格式化token（jwt格式） */
export const formatToken = (token: string): string => {
  return "Bearer " + token;
};

/** 是否有按钮级别的权限（委托 @free-code/store.hasPermission，支持 `*` 与点分前缀） */
export const hasPerms = (value: string | Array<string>): boolean => {
  if (!value) return false;
  const userStore = useUserStore(store);
  return Array.isArray(value)
    ? value.every(permission => userStore.hasPermission(permission))
    : userStore.hasPermission(value);
};
