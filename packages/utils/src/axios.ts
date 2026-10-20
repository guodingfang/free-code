import type { RequestClientOptions } from '@free-code/request';
import { RequestClient } from '@free-code/request';
import { installAuthRefresh } from './authRefresh';

function createHttpClient(baseURL: string, options?: RequestClientOptions) {
  const client = new RequestClient({
    baseURL,
    timeout: 60_000,
    // @free-code/request 会给实例挂默认 Content-Type: application/json;charset=utf-8。
    // 这个实例同时服务页面数据引擎（可能跨域直连网关）：GET 带上非简单头会触发浏览器
    // CORS 预检，表现就是每次调用多出一条 OPTIONS 204 + 实际请求 200。
    // 置空实例级默认头，让 GET 回到简单请求；POST/PUT 的 JSON Content-Type 由 axios
    // 按请求体自动补上，需要显式头的调用方仍可通过 options / 单次 config 传入。
    headers: {},
    ...options,
  });
  installAuthRefresh(client.instance);

  return client;
}

const baseURL = typeof import.meta !== 'undefined' ? (import.meta as any).env?.VITE_BASE_URL || '/api' : '/api';

export const requestClient = createHttpClient(baseURL);

export default requestClient.instance;
