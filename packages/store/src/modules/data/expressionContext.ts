import type { ApiState } from '@free-code/types';
import { localStorageReader, sessionStorageReader } from '@free-code/utils';
import { useVariableStore } from '../variable';
import { resolveActiveEnv } from './env';

/**
 * 构建表达式上下文：{ apis, vars, sessionStorage, localStorage }
 *
 * 这是**全部组件侧表达式的唯一上下文来源** —— FreeRender 的 props 求值 / 数据转换管道
 * （resolveConfig）、expression 型数据源、拦截器规则（buildRuleContext 在此之上加 env）
 * 都走这里，所以 storage 只需要在这里挂一次。
 *
 * sessionStorage / localStorage 是只读 shim（见 @free-code/utils storage.ts），
 * 与浏览器同名同形但**不是**真全局；引擎不回落全局，因此不会误用到真的 sessionStorage。
 * 传的是惰性方法对象而非快照：读值永远是最新的，也不会在逐组件求值时遍历整个 storage。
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
 * 拦截器 / 规则表达式的基准 context：{ apis, vars, storage, env }。
 *
 * env 与 `data/env.ts` 的 resolveEnvUrl 同口径：页面显式选择 > 构建期 VITE_ENV > 'dev'
 *（valueByEnv 的槽位选择也读这里的 env）。
 */
export function buildRuleContext(states: Record<string, ApiState>, explicitEnv?: string): Record<string, any> {
  return { ...buildExpressionContext(states), env: resolveActiveEnv(explicitEnv) };
}
