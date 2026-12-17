import type { ApiState } from '@free-code/types';
import { dateHelpers, localStorageReader, sessionStorageReader } from '@free-code/utils';
import { useVariableStore } from '../variable';
import { resolveActiveEnv } from './env';

/**
 * 组件表达式唯一上下文；`apis` 必须是惰性视图 —— 快照会让建上下文订阅所有接口。
 */
export function buildExpressionContext(states: Record<string, ApiState>): Record<string, any> {
  /*
   * 读某个接口才订阅某个接口：快照式视图 / Object.keys(states) 会把「任一接口新增状态」
   * 变成全页组件的依赖，首屏每个接口落地都让整页 computed 作废（图表被反复 setOption）。
   * 枚举（Object.keys / 展开 / JSON）仍走 ownKeys，此时才订阅键集合。
   */
  const readState = (id: string) => {
    const state = states[id];
    return state && { data: state.data, loading: state.loading, error: state.error, rawData: state.rawData };
  };
  const apis = new Proxy(
    {},
    {
      get(_target, property) {
        if (typeof property !== 'string') return undefined;
        const state = readState(property);
        // 非接口键沿用普通对象原型，避免 toJSON / toString 之类的既有用法被破坏
        return state ?? Reflect.get(Object.prototype, property);
      },
      has(_target, property) {
        return typeof property === 'string' && property in states;
      },
      ownKeys() {
        return Object.keys(states);
      },
      getOwnPropertyDescriptor(_target, property) {
        if (typeof property !== 'string') return undefined;
        const state = readState(property);
        if (!state) return undefined;
        return { enumerable: true, configurable: true, writable: true, value: state };
      },
    },
  );
  return {
    apis: apis as Record<string, any>,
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
