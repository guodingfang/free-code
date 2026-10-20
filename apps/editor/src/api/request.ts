import type { RequestClientOptions } from '@free-code/request';

import { ElMessage } from 'element-plus';
import { getAccessToken } from '@free-code/utils';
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
 * 业务失败（HTTP 200 + 非零 code）**目前不会被判失败**：`responseReturn: 'data'` 的解包在
 * `@free-code/request` 的 `preset-interceptors` 里完成，而它对非零 code 走的是「兼容」分支 ——
 * 直接 `return data` 节点（通常为 null），既不抛也不提示，所以上面的 `errorMessageResponseInterceptor`
 * 收不到（它只实现 `rejected`）。后果：变更类接口在业务失败后仍会照常弹「成功」，读接口拿到 null。
 * 视图层因此对「拿实体回来」的写接口多了一次空值判断（如 `if (!meta)`），免得今天的提示变成 TypeError。
 *
 * 修法在其源头（`packages/request/src/request-client/preset-interceptors.ts:34-37`，删掉那个 else
 * 让它落到末尾的 throw）：抛出后 `RequestClient.request` 会把**信封**交给调用方，`error.message`
 * 就是后端原文，正是上面这段回调在用的字段。api 层已按「直返 data」写好，届时无需再改。
 */
export const requestClient = createRequestClient(import.meta.env.VITE_BASE_URL || '/api', {
  responseReturn: 'data',
});
