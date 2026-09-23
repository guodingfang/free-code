import axios from 'axios';
import { installAuthRefresh } from './authRefresh';

/*
 * 创建实例
 * 与后端服务通信
 */
const HttpClient = axios.create({
  baseURL: typeof import.meta !== 'undefined' ? (import.meta as any).env?.VITE_BASE_URL || '/api' : '/api',
});

/**
 * 请求拦截器
 * 功能：配置请求头
 */
HttpClient.interceptors.request.use(
  (config) => {
    const token = typeof localStorage !== 'undefined' ? localStorage.getItem('token') : null;
    // **兜底**，不是赋值：调用方显式指定的 authorization 优先，平台 token 只在其缺席时补上。
    // 用 AxiosHeaders.has() 而不是读 config.headers.authorization —— has 是大小写不敏感的
    // （首字母大写的 `Authorization` 也认得出），读属性会漏判。
    // 为什么必须兜底：F-1 之后 editor / renderer 的 localStorage 里也有平台 JWT，无条件注入会让
    // 每个组件数据源请求都把平台凭证发到外部系统。见 docs/F1票据登录态实施方案.md §6、
    // docs/组件数据源凭证传递方案.md §5.2。
    if (token && !config.headers.has('authorization')) {
      config.headers.set('authorization', 'Bearer ' + token);
    }
    return config;
  },
  (error) => {
    console.error('网络错误，请稍后重试');
    return Promise.reject(error);
  },
);

/**
 * 响应拦截器
 * 功能：处理异常 + access token 失效时刷新令牌并重放原请求（F-3，见 authRefresh.ts）
 */
installAuthRefresh(HttpClient);

export default HttpClient;
