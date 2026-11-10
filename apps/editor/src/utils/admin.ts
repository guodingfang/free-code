/**
 * admin 地址：`VITE_ADMIN_URL` 优先；本地开发按 hostname + 9539 推导。
 */
const adminBase =
  (import.meta.env.VITE_ADMIN_URL as string) || `${window.location.protocol}//${window.location.hostname}:9539`;

/** 退出登录后的落地页 */
export const adminLoginUrl = `${adminBase.replace(/\/+$/, '')}/login`;
