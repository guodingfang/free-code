import type { ApiState } from '@free-code/types';
import { localStorageReader, sessionStorageReader } from '@free-code/utils';
import { useVariableStore } from '../variable';
import { resolveActiveEnv } from './env';

/**
 * 组件侧表达式的唯一上下文来源（FreeRender / 数据源 / 拦截器都走这里）。
 * storage 是只读惰性 shim，不是真全局；引擎不回落全局，故不会误用浏览器 sessionStorage。
 *
 * `apis` 必须是惰性视图而非一次性快照：快照的建库动作会读遍每个接口的 data / loading /
 * error / rawData，等于让「建上下文」订阅所有接口 —— 任意接口落地都会作废整页组件的 computed。
 * 用 getter 后，只有表达式真的读到 `apis.x`，才在读取它的 effect 上登记依赖。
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
