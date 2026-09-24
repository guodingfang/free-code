import type { RequestClientOptions } from '@free-code/request';

import { message } from '@/utils/message';
import { installAuthRefresh } from '@free-code/utils/authRefresh';
import { RequestClient, defaultResponseInterceptor, errorMessageResponseInterceptor } from '@free-code/request';
import { useUserStore } from '@free-code/store';

/**
 * 建立请求客户端。传输层用 `@free-code/request`，本文件负责把它按本仓的约定配好。
 */
function createRequestClient(baseURL: string, options?: RequestClientOptions) {
  const client = new RequestClient({ ...options, timeout: 60_000, baseURL });

  client.addRequestInterceptor({
    fulfilled: (config) => {
      const token = useUserStore().token;
      if (token && !config.headers.has('authorization')) {
        config.headers.set('authorization', `Bearer ${token}`);
      }
      return config;
    },
  });

  installAuthRefresh(client.instance);

  client.addResponseInterceptor(
    defaultResponseInterceptor({
      codeField: 'code',
      dataField: 'data',
      successCode: 0,
    }),
  );

  client.addResponseInterceptor(
    errorMessageResponseInterceptor((fallbackMessage: string, error) => {
      const responseData = error?.response?.data ?? {};
      message(responseData?.message ?? responseData?.error ?? fallbackMessage, { type: 'error' });
    }),
  );

  return client;
}

/**
 * 业务失败（HTTP 200 + 非零 code）**目前不会被判失败**：`responseReturn: 'data'` 的解包在
 * `@free-code/request` 的 `preset-interceptors` 里完成，而它对非零 code 走的是「兼容」分支 ——
 * 直接 `return data` 节点，既不抛也不提示，所以上面的 `errorMessageResponseInterceptor` 收不到
 * （它只实现 `rejected`）。后果：变更类接口在业务失败后仍会照常弹「成功」。
 *
 * 修法在其源头（`packages/request/src/request-client/preset-interceptors.ts:34-37`，删掉那个 else
 * 让它落到末尾的 throw）：抛出后 `RequestClient.request` 会把**信封**交给调用方，`error.message`
 * 就是后端原文，正是上面这段回调在用的字段。api 层已按「直返 data」写好，届时无需再改。
 */
export const requestClient = createRequestClient(import.meta.env.VITE_BASE_URL || '/api', {
  responseReturn: 'data',
});

export const baseRequestClient = new RequestClient({ baseURL: import.meta.env.VITE_BASE_URL || '/api' });
