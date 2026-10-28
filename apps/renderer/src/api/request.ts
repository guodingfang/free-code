import { createPlatformRequestClient } from '@free-code/utils';

/** 拦截器栈与 editor/admin 共用；令牌由工厂从 localStorage 读取，不经过 store。 */
export const requestClient = createPlatformRequestClient({ responseReturn: 'data' });
