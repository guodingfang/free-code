import type { RequestClientOptions } from '@free-code/request';

import { ElMessage } from 'element-plus';
import { formatAccessToken, getAccessToken } from '@free-code/utils';
import { installAuthRefresh } from '@free-code/utils/authRefresh';
import { RequestClient, defaultResponseInterceptor, errorMessageResponseInterceptor } from '@free-code/request';

/**
 * 建立请求客户端。传输层用 `@free-code/request`，本文件负责把它按本仓的约定配好。
 *
 * 与 `apps/editor/src/api/request.ts` **逐字节相同**（两个 app 的 api 层本就不共享，见 CLAUDE.md）；
 * 与 `apps/admin/src/api/request.ts` 的唯一差别是 token 来源：admin 读 `useUserStore().token`，
 * 这里读 `getAccessToken()`（落 localStorage）。两者取值等价（`ACCESS_TOKEN_KEY === 'token'`，
 * 且刷新后的事件监听器会把 store 同步回最新），之所以不用 store：renderer 原先经共享 `HttpClient`
 * 时读的就是 localStorage，保持同义可以少一个「拦截器执行时 pinia 是否已激活」的前提。
 */
function createRequestClient(baseURL: string, options?: RequestClientOptions) {
  const client = new RequestClient({ ...options, timeout: 60_000, baseURL });

  client.addRequestInterceptor({
    fulfilled: (config) => {
      const token = getAccessToken();
      // **兜底**，不是赋值：调用方显式指定的 authorization 优先，平台 token 只在其缺席时补上。
      // 用 AxiosHeaders.has() 而不是读 config.headers.authorization —— has 是大小写不敏感的
      // （首字母大写的 `Authorization` 也认得出），读属性会漏判。
      // 为什么必须兜底：F-1 之后 editor / renderer 的 localStorage 里也有平台 JWT，无条件注入会让
      // 每个组件数据源请求都把平台凭证发到外部系统。见 docs/F1票据登录态实施方案.md §6、
      // docs/组件数据源凭证传递方案.md §5.2。
      if (token && !config.headers.has('authorization')) {
        config.headers.set('authorization', formatAccessToken(token));
      }
      return config;
    },
  });

  /*
   * 顺序不能动：`installAuthRefresh` 靠读**原始信封**的 `response.data.code === 1002` 决定
   * 「刷新令牌并重放原请求」，必须排在下面那个解包的 defaultResponseInterceptor **之前**
   * （axios 的响应拦截器按注册顺序执行）。挪到它后面时 response 已经是 data 节点、`.code` 恒为
   * undefined，1002 这条分支会**静默失效** —— 而它正是「token 过期后无感续期」的入口。
   */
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
 * 业务失败（HTTP 200 + 非零 code）**目前不会被判失败**：`responseReturn: 'data'` 的解包在
 * `@free-code/request` 的 `preset-interceptors` 里完成，而它对非零 code 走的是「兼容」分支 ——
 * 直接 `return data` 节点（通常为 null），既不抛也不提示，所以上面的 `errorMessageResponseInterceptor`
 * 收不到（它只实现 `rejected`）。后果：本次重构后 renderer 的读接口在业务失败时拿到的是 null，
 * 由 `views/demo/index.tsx` 的回落分支兜住（演示数据），不会白屏。
 *
 * 修法在其源头（`packages/request/src/request-client/preset-interceptors.ts:34-37`，删掉那个 else
 * 让它落到末尾的 throw）：抛出后 `RequestClient.request` 会把**信封**交给调用方，`error.message`
 * 就是后端原文，正是上面这段回调在用的字段。api 层已按「直返 data」写好，届时无需再改。
 */
export const requestClient = createRequestClient(import.meta.env.VITE_BASE_URL || '/api', {
  responseReturn: 'data',
});
