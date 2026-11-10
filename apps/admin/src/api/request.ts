import { createPlatformRequestClient } from '@free-code/utils';
import { message } from '@/utils/message';

/**
 * admin 请求客户端；与 editor / renderer 共用工厂，只有错误提示走本端 `message()`。
 */
export const requestClient = createPlatformRequestClient({
  responseReturn: 'data',
  notifyError: (text) => message(text, { type: 'error' }),
});
