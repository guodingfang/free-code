/**
 * admin 应用地址。
 *
 * editor 自身没有登录页，「退出登录」要把用户送回 admin 的 /login。部署形态有两种：
 * - 联调 / 生产：由 `VITE_ADMIN_URL` 显式给出；
 * - 本地开发：admin 与 editor 同机不同端口（admin 默认 9539），按当前 hostname 推导即可，
 *   这样同事用局域网 IP 打开 editor 时也能跳回同一台机器的 admin。
 */
const adminBase =
  (import.meta.env.VITE_ADMIN_URL as string) || `${window.location.protocol}//${window.location.hostname}:9539`;

/** 退出登录后的落地页 */
export const adminLoginUrl = `${adminBase.replace(/\/+$/, '')}/login`;
