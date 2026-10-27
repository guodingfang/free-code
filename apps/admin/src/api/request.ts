import type { RequestClientOptions } from '@free-code/request';

import { message } from '@/utils/message';
import { installAuthRefresh } from '@free-code/utils/authRefresh';
import { RequestClient, defaultResponseInterceptor, errorMessageResponseInterceptor } from '@free-code/request';
import { formatAccessToken, getAccessToken } from '@free-code/utils';

/**
 * 建立请求客户端。传输层用 `@free-code/request`，本文件负责把它按本仓的约定配好。
 */
function createRequestClient(baseURL: string, options?: RequestClientOptions) {
  const client = new RequestClient({ ...options, timeout: 60_000, baseURL });

  client.addRequestInterceptor({
    fulfilled: (config) => {
      const token = getAccessToken();

      console.log('🚀 ~ createRequestClient ~ token:', token);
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

  client.addResponseInterceptor(
    errorMessageResponseInterceptor((fallbackMessage: string, error) => {
      const responseData = error?.response?.data ?? {};
      console.log('🚀 ~ createRequestClient ~ responseData:', responseData);
      message(responseData?.message ?? responseData?.error ?? fallbackMessage, { type: 'error' });
    }),
  );

  return client;
}

export const requestClient = createRequestClient(import.meta.env.VITE_BASE_URL || '/api', {
  responseReturn: 'data',
});

export const baseRequestClient = new RequestClient({ baseURL: import.meta.env.VITE_BASE_URL || '/api' });
