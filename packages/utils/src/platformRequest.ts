import type { RequestClientOptions } from '@free-code/request';
import { RequestClient, defaultResponseInterceptor, errorMessageResponseInterceptor } from '@free-code/request';
import { ElMessage } from 'element-plus';
import { formatAccessToken, getAccessToken, installAuthRefresh } from './authRefresh';

/**
 * 平台请求客户端：各 app 的 `src/api/*` 与 store 的平台接口共用这一份拦截器栈。
 *
 * 与 `pageApiRequest.ts` 的分工（两个文件名就是区分点）：
 * - **这里**是「带平台登录态」的请求：兜底注入 authorization、业务码 1002 换牌重放、
 *   按 `code === 0` 解包、失败弹提示；
 * - `pageApiClient` 是「页面配置的接口」（数据引擎）的出网点：凭证只来自配置，不碰平台
 *   登录态，成功码按接口自己的 `result` 映射校验。
 *
 * 拦截器顺序是承重的：`installAuthRefresh` 读**原始信封**的 `code === 1002` 决定「刷新令牌
 * 并重放原请求」，必须排在下面的解包拦截器**之前**（axios 的响应拦截器按注册顺序执行）。
 * 挪到后面时 response 已是 data 节点、`.code` 恒为 undefined，换牌会静默失效。
 */

export interface PlatformRequestClientOptions extends RequestClientOptions {
  /**
   * 错误提示出口，缺省 `ElMessage.error`。
   * admin 传本端的 `message()` 以套 pure-message 皮肤，其余端用默认值即可。
   *
   * 传输层失败的中文文案由 `errorMessageResponseInterceptor` 按 HTTP 状态码给出
   * （500 → 「服务器内部错误，请稍后再试。」、401 → 「登录认证过期…」），经 fallbackMessage
   * 交进来；后端信封里的 message 优先。取值顺序照 admin，别自己另造文案。
   */
  notifyError?: (message: string, error?: unknown) => void;
}

function resolveBaseURL(): string {
  // store 等共享包按纯 tsc 编译，没有 vite/client 类型；与 pageApiRequest.ts 同款守卫
  return typeof import.meta !== 'undefined' ? (import.meta as any).env?.VITE_BASE_URL || '/api' : '/api';
}

export function createPlatformRequestClient(options: PlatformRequestClientOptions = {}): RequestClient {
  const { notifyError, ...clientOptions } = options;
  const client = new RequestClient({ timeout: 60_000, baseURL: resolveBaseURL(), ...clientOptions });

  // 平台令牌兜底注入：调用方显式指定的 authorization 优先（外部系统凭证不能被覆盖）。
  // 用 AxiosHeaders.has() 而不是读 config.headers.authorization —— has 是大小写不敏感的
  //（首字母大写的 `Authorization` 也认得出），读属性会漏判。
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

  client.addResponseInterceptor(defaultResponseInterceptor({ codeField: 'code', dataField: 'data', successCode: 0 }));

  client.addResponseInterceptor(
    errorMessageResponseInterceptor((fallbackMessage: string, error) => {
      const responseData = error?.response?.data ?? {};
      const text = responseData?.message ?? responseData?.error ?? fallbackMessage;
      if (notifyError) notifyError(text, error);
      else ElMessage.error(text);
    }),
  );

  return client;
}
