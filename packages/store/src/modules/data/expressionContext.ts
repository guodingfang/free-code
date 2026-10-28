import type { ApiState } from '@free-code/types';
import { localStorageReader, sessionStorageReader } from '@free-code/utils';
import { useVariableStore } from '../variable';
import { resolveActiveEnv } from './env';

/**
 * 组件侧表达式的唯一上下文来源（FreeRender / 数据源 / 拦截器都走这里）。
 * storage 是只读惰性 shim，不是真全局；引擎不回落全局，故不会误用浏览器 sessionStorage。
 */
export function buildExpressionContext(states: Record<string, ApiState>): Record<string, any> {
  const apis: Record<string, any> = {};
  Object.entries(states).forEach(([id, apiState]) => {
    apis[id] = { data: apiState.data, loading: apiState.loading, error: apiState.error, rawData: apiState.rawData };
  });
  return {
    apis,
    vars: useVariableStore().values,
    sessionStorage: sessionStorageReader,
    localStorage: localStorageReader,
  };
}

/**
 * 规则表达式 context，在基础 context 上补 env（口径同 resolveEnvUrl：
 * 页面显式选择 > VITE_ENV > 'dev'，valueByEnv 槽位也读它）。
 */
export function buildRuleContext(states: Record<string, ApiState>, explicitEnv?: string): Record<string, any> {
  return { ...buildExpressionContext(states), env: resolveActiveEnv(explicitEnv) };
}
