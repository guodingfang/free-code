import { createPlatformRequestClient } from '@free-code/utils';

/**
 * 渲染器宿主的平台请求客户端：独立站点与乾坤子应用共用同一份拦截器栈。
 * 令牌由工厂读取（子应用模式下由 `configureAccessTokenProvider` 注入父应用令牌）。
 */
export const rendererRequestClient = createPlatformRequestClient({ responseReturn: 'data' });
