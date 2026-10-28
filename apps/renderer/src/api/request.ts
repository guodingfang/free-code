import { createPlatformRequestClient } from '@free-code/utils';

/**
 * 平台接口请求客户端（renderer）。
 *
 * 拦截器栈在 `@free-code/utils` 的 `createPlatformRequestClient` 里，与 editor / admin
 * 共用同一份；平台令牌由工厂从 localStorage 读取（`getAccessToken()`），不经过 store。
 */
export const requestClient = createPlatformRequestClient({ responseReturn: 'data' });
