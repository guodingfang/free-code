import { createPlatformRequestClient } from '@free-code/utils';

/**
 * 平台请求客户端（editor）：拦截器栈在 `createPlatformRequestClient`，这里只声明 baseURL 与直接返回 data。
 */
export const requestClient = createPlatformRequestClient({ responseReturn: 'data' });
