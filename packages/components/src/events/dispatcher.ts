import { useDataStore, buildExpressionContext } from '@free-code/store';
import { resolveExpressions } from '@free-code/utils';
import { ElMessage } from 'element-plus';
import type { Action, EventType } from '@free-code/types';

/** 事件动作上下文：$event + 数据源状态（apis） + 页面变量（vars） */
export interface EventContext {
  $event: any;
  apis: Record<string, any>;
  vars: Record<string, any>;
}

/**
 * 合并「展开对象」参数：spreadArgs 每项的 value 已由 resolveExpressions 求值，
 * 若为普通对象则把它的每个字段并入请求参数，归置沿用该项的 mode。
 * 与显式 args 同名时显式参数优先 —— 逐项配置比整体展开更具体。
 * 非对象（变量不存在 / 是数组或标量）只告警不阻断：展开是可选增强，不能拖垮整个动作。
 */
function mergeSpreadArgs(payload: any): { args?: Record<string, any>; argModes?: Record<string, 'query' | 'body'> } {
  const spreadArgs: any[] = Array.isArray(payload?.spreadArgs) ? payload.spreadArgs : [];
  if (!spreadArgs.length) return { args: payload?.args, argModes: payload?.argModes };
  const args: Record<string, any> = {};
  const argModes: Record<string, 'query' | 'body'> = {};
  spreadArgs.forEach((spreadArg) => {
    const value = spreadArg?.value;
    if (value === undefined || value === null || value === '') return;
    if (typeof value !== 'object' || Array.isArray(value)) {
      console.warn('[ActionDispatcher] 展开参数不是普通对象，已忽略：', value);
      return;
    }
    const mode = spreadArg.mode === 'query' || spreadArg.mode === 'body' ? spreadArg.mode : undefined;
    Object.entries(value).forEach(([key, fieldValue]) => {
      args[key] = fieldValue;
      if (mode) argModes[key] = mode;
    });
  });
  Object.assign(args, payload?.args || {});
  Object.assign(argModes, payload?.argModes || {});
  return { args, argModes };
}

/** 动作执行器：type → 执行函数（params 已做表达式求值） */
const executors: Record<string, (payload: any, context: EventContext) => void | Promise<void>> = {
  // 调用数据源（强制加载并传参），共享 states 更新会驱动绑定同一 apiId 的组件重渲染
  callApi: (payload) => {
    const { args, argModes } = mergeSpreadArgs(payload);
    useDataStore().load(payload.apiId, args, argModes);
  },
  // callApi 简写（无参刷新）
  refresh: (payload) => {
    useDataStore().load(payload.apiId);
  },
  // 消息提示
  message: (payload) => {
    const handler = (ElMessage as any)[payload.type || 'success'];
    if (typeof handler === 'function') handler(payload.content);
    else ElMessage(payload.content);
  },
};

/** 顺序执行动作链；默认异常中断，continueOnError 可继续 */
export async function runActions(actions: Action[], context: EventContext): Promise<void> {
  for (const action of actions || []) {
    try {
      const executor = executors[action.type];
      if (!executor) {
        console.warn(`[ActionDispatcher] 未实现的动作类型: ${action.type}`);
        continue;
      }
      await executor(resolveExpressions(action.params, context), context);
    } catch (error) {
      console.error(`[ActionDispatcher] 动作 ${action.type} 执行失败:`, error);
      if (!action.continueOnError) break;
    }
  }
}

/**
 * 由 config.events 生成 { onClick, onSearch, ... } 事件回调，供渲染时注入组件。
 * 纯函数（只创建闭包，无副作用），副作用仅在事件真正触发时由 runActions 产生。
 */
export function buildEventHandlers(
  events: EventType[] | undefined,
  dataStore: ReturnType<typeof useDataStore>,
): Record<string, (payload?: any) => Promise<void>> {
  const handlers: Record<string, (payload?: any) => Promise<void>> = {};
  (events || []).forEach((event) => {
    handlers[event.eventName] = (payload?: any) => {
      const { apis, vars } = buildExpressionContext(dataStore.states);
      const context: EventContext = { $event: payload, apis, vars };
      return runActions(event.actions, context);
    };
  });
  return handlers;
}
