import { createPlatformRequestClient } from '@free-code/utils';
import { message } from '@/utils/message';

/**
 * 平台接口请求客户端（admin）。
 *
 * 与 editor / renderer 共用 `@free-code/utils` 的 `createPlatformRequestClient`；
 * 唯一差别是错误提示走本端的 `message()`（pure-message 皮肤），而不是 ElMessage 默认样式。
 */
export const requestClient = createPlatformRequestClient({
  responseReturn: 'data',
  notifyError: (text) => message(text, { type: 'error' }),
});
