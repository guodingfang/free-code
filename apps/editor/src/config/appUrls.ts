/** 组件手册地址：同源部署可在 env 里改成相对路径，独立启动用绝对地址 */
export const HANDBOOK_URL = (import.meta.env.VITE_HANDBOOK_URL as string) || 'http://192.168.9.123:9541';
