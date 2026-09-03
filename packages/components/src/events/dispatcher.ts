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

/** 动作执行器：type → 执行函数（params 已做表达式求值） */
const executors: Record<string, (p: any, ctx: EventContext) => void | Promise<void>> = {
  // 调用数据源（强制加载并传参），共享 states 更新会驱动绑定同一 apiId 的组件重渲染
  callApi: (p) => {
    useDataStore().load(p.apiId, p.args, p.argModes);
  },
  // callApi 简写（无参刷新）
  refresh: (p) => {
    useDataStore().load(p.apiId);
  },
  // 消息提示
  message: (p) => {
    const fn = (ElMessage as any)[p.type || 'success'];
    if (typeof fn === 'function') fn(p.content);
    else ElMessage(p.content);
  },
};

/** 顺序执行动作链；默认异常中断，continueOnError 可继续 */
export async function runActions(actions: Action[], ctx: EventContext): Promise<void> {
  for (const action of actions || []) {
    try {
      const executor = executors[action.type];
      if (!executor) {
        console.warn(`[ActionDispatcher] 未实现的动作类型: ${action.type}`);
        continue;
      }
      await executor(resolveExpressions(action.params, ctx), ctx);
    } catch (e) {
      console.error(`[ActionDispatcher] 动作 ${action.type} 执行失败:`, e);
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
  (events || []).forEach((evt) => {
    handlers[evt.eventName] = (payload?: any) => {
      const { apis, vars } = buildExpressionContext(dataStore.states);
      const ctx: EventContext = { $event: payload, apis, vars };
      return runActions(evt.actions, ctx);
    };
  });
  return handlers;
}
