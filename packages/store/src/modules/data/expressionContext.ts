import type { ApiState } from '@free-code/types';
import { dateHelpers, localStorageReader, sessionStorageReader } from '@free-code/utils';
import { useVariableStore } from '../variable';
import { resolveActiveEnv } from './env';

/**
 * 组件表达式唯一上下文；`apis` 必须是惰性视图 —— 快照会让建上下文订阅所有接口。
 */
export function buildExpressionContext(states: Record<string, ApiState>): Record<string, any> {
  const apis: Record<string, any> = {};
  Object.keys(states).forEach((id) => {
    // enumerable 保证 JSON.stringify / 展开 / Object.keys 等既有用法行为不变
    Object.defineProperty(apis, id, {
      enumerable: true,
      get() {
        const state = states[id];
        return state && { data: state.data, loading: state.loading, error: state.error, rawData: state.rawData };
      },
    });
  });
  return {
    apis,
    vars: useVariableStore().values,
    // 日期函数：`{{ date.range(-7, 0, { cross: 'month' }) }}`。只按本机时区算，不读页面状态
    date: dateHelpers,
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
