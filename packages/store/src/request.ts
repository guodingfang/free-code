import { createPlatformRequestClient } from '@free-code/utils';

/**
 * store 平台/配套接口客户端（模块详情、字典、变量、数据源、组件配置），
 * 与各 app 的 api/request.ts 同源；页面数据引擎走 pageApiClient。
 */
export const storeRequestClient = createPlatformRequestClient({ responseReturn: 'data' });
