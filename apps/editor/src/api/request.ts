import { createPlatformRequestClient } from '@free-code/utils';

/**
 * 平台接口请求客户端（editor）。
 *
 * 拦截器栈（token 兜底注入 → 1002 换牌重放 → 按 code===0 解包 → 失败提示）在
 * `@free-code/utils` 的 `createPlatformRequestClient` 里，各 app 与 store 共用同一份；
 * 这里只声明本端约定：baseURL 读构建期环境变量、响应直接给 data 节点。
 */
export const requestClient = createPlatformRequestClient({ responseReturn: 'data' });
