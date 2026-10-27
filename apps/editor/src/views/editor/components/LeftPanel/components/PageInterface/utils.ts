import type { RequestInterceptors } from '@free-code/types';

/** 启用规则计数（enabled !== false 才算） */
export const countRules = (rules?: Array<{ enabled?: boolean }> | null) =>
  (rules || []).filter((rule) => rule && rule.enabled !== false).length;

export const countInterceptorRules = (interceptors?: RequestInterceptors | null) =>
  countRules(interceptors?.before) + countRules(interceptors?.after);
