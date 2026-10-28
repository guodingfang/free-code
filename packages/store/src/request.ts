import { createPlatformRequestClient } from '@free-code/utils';

/**
 * store 平台/配套接口专用客户端（模块详情、字典、变量、数据源、组件配置）。
 *
 * 与各 app 的 `src/api/request.ts` 是同一份实现（`@free-code/utils` 的
 * `createPlatformRequestClient`）；页面数据引擎走另一个出网点 `pageApiClient`。
 */
export const storeRequestClient = createPlatformRequestClient({ responseReturn: 'data' });
