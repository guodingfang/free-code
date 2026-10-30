import type { RuntimeSelfCheckRunOptions } from './types';

/** 默认演练事件但不发写请求：写请求会真的改服务端数据，必须由用户显式勾选才放行 */
export const DEFAULT_RUNTIME_SELF_CHECK_OPTIONS: RuntimeSelfCheckRunOptions = {
  includeEvents: true,
  includeWriteRequests: false,
};
