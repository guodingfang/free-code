import type { RequestClientOptions } from '@free-code/request';

import { ElMessage } from 'element-plus';
import { formatAccessToken, getAccessToken } from '@free-code/utils';
import { installAuthRefresh } from '@free-code/utils/authRefresh';
import { RequestClient, defaultResponseInterceptor, errorMessageResponseInterceptor } from '@free-code/request';

/**
 * 建立请求客户端。传输层用 `@free-code/request`，本文件负责把它按本仓的约定配好。
 */
function createRequestClient(baseURL: string, options?: RequestClientOptions) {
  const client = new RequestClient({ ...options, timeout: 60_000, baseURL });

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

  client.addResponseInterceptor(
    defaultResponseInterceptor({
      codeField: 'code',
      dataField: 'data',
      successCode: 0,
    }),
  );

  // 传输层失败的中文文案由 errorMessageResponseInterceptor 自己按 HTTP 状态码给出
  // （500 → 「服务器内部错误，请稍后再试。」、401 → 「登录认证过期…」），经 fallbackMessage 交进来；
  // 后端信封里的 message 优先。取值顺序照 admin，别自己另造文案。
  client.addResponseInterceptor(
    errorMessageResponseInterceptor((fallbackMessage: string, error) => {
      const responseData = error?.response?.data ?? {};
      ElMessage.error(responseData?.message ?? responseData?.error ?? fallbackMessage);
    }),
  );

  return client;
}

/**
 * 业务失败（HTTP 200 + 非零 code）由 `defaultResponseInterceptor` 判为失败：它抛出带 `response`
 * 的对象，`RequestClient.request` 于是把**信封**（`{ code, data, message }`）交给调用方，
 * 与传输层失败一起进上面的 `errorMessageResponseInterceptor` —— 后端 `message` 优先，
 * 取不到才用状态码兜底文案。变更类接口不会在业务失败后照常弹「成功」。
 *
 * 视图层里 `if (!meta)` 这类空值判断仍保留：它兜的是「成功但 data 为空」，不是业务失败。
 */
export const requestClient = createRequestClient(import.meta.env.VITE_BASE_URL || '/api', {
  responseReturn: 'data',
});
