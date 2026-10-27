import type { RequestClientOptions } from '@free-code/request';
import { RequestClient } from '@free-code/request';
import { formatAccessToken, getAccessToken, installAuthRefresh } from './authRefresh';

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

  /**
   * 平台令牌兜底注入（F-1 §6 / 组件数据源凭证传递方案 §5.2）。
   *
   * 这个实例是 store 层（页面 / 数据源 / 字典 / 组件配置）的**唯一出网点**：
   * 不带 Authorization 时，每个请求都会先被网关判 1002，再由 `installAuthRefresh`
   * 换一次牌、带着新令牌重放才成功 —— 表现就是「首包没 token、刷新接口返回后才有」。
   *
   * - **兜底，不是赋值**：调用方显式指定的 authorization 优先（数据源 `def.headers`
   *   或拦截器规则 `setHeader` 设的外部系统凭证不能被平台 token 覆盖）。
   * - 用 `AxiosHeaders.has()` 而不是读 `config.headers.authorization` —— has 大小写不敏感
   *   （首字母大写的 `Authorization` 也认得出），读属性会漏判。
   */
  client.addRequestInterceptor({
    fulfilled: (config) => {
      const token = getAccessToken();
      if (token && !config.headers.has('authorization')) {
        config.headers.set('authorization', formatAccessToken(token));
      }
      return config;
    },
  });

  installAuthRefresh(client);

  return client;
}

const baseURL = typeof import.meta !== 'undefined' ? (import.meta as any).env?.VITE_BASE_URL || '/api' : '/api';

export const requestClient = createHttpClient(baseURL);

export default requestClient.instance;
