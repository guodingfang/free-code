import type { RuntimeSelfCheckRunOptions } from './types';

/**
 * 默认口径：演练事件，但不发写请求。
 *
 * 写请求会真的改服务端数据，自检又是在当前环境（可能是准生产）上跑的，
 * 所以必须由用户显式勾选才放行。
 */
export const DEFAULT_RUNTIME_SELF_CHECK_OPTIONS: RuntimeSelfCheckRunOptions = {
  includeEvents: true,
  includeWriteRequests: false,
};
