import { createPlatformRequestClient } from '@free-code/utils';
import { message } from '@/utils/message';

/**
 * admin 请求客户端；与 editor / renderer 共用工厂，只有错误提示走本端 `message()`。
 */

/** 1003 = 功能权限或 ACL 拒绝；后端 message 只有「无权限」，这里统一成可执行的提示 */
const FORBIDDEN_CODE = 1003;

export const requestClient = createPlatformRequestClient({
  responseReturn: 'data',
  notifyError: (text, error) => {
    const code = (error as { response?: { data?: { code?: unknown } } } | undefined)?.response?.data?.code;
    const forbidden = code === FORBIDDEN_CODE || code === String(FORBIDDEN_CODE);
    message(forbidden ? '没有该操作权限' : text, { type: 'error' });
  },
});
