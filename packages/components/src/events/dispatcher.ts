import { useDataStore, useVariableStore, buildExpressionContext, mergeSpreadArgs } from '@free-code/store';
import { resolveExpressions, saveBlobAsFile } from '@free-code/utils';
import { ElMessage } from 'element-plus';
import type { Action, EventType } from '@free-code/types';

/** 事件动作上下文：$event + 数据源状态（apis） + 页面变量（vars） */
export interface EventContext {
  $event: any;
  apis: Record<string, any>;
  vars: Record<string, any>;
  /** 表达式里的 date 命名空间；漏了它 `{{ date.xxx() }}` 会求值失败并把原文发出去 */
  date?: Record<string, any>;
  sessionStorage?: any;
  localStorage?: any;
  /** 静默模式：自检演练事件时不弹提示（避免一次自检刷出一屏 toast） */
  silent?: boolean;
}

/** 把动作里手填的 `true / false / null / 数字 / JSON` 还原成对应类型；普通文本原样保留。 */
function parseVariableValue(value: any): any {
  if (typeof value !== 'string') return value;
  const text = value.trim();
  if (!text) return '';
  if (text === 'true') return true;
  if (text === 'false') return false;
  if (text === 'null') return null;
  // 19 位雪花 ID 超出 Number.MAX_SAFE_INTEGER：转数字会丢精度（...530 → ...500），
  // 后端按错误 tenantId 查不到数据，表现为「当前租户未配置场站」。
  if (/^-?\d+$/.test(text)) {
    const numeric = Number(text);
    return Number.isSafeInteger(numeric) ? numeric : value;
  }
  if (/^-?\d+(\.\d+)?$/.test(text)) return Number(text);
  try {
    return JSON.parse(text);
  } catch {
    return value;
  }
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
  /**
   * 导出文件：按接口定义发二进制请求再存盘。
   *
   * 文件名优先取响应头，其次动作里配的 `filename`。自检演练时不真的下载（会往磁盘丢文件）。
   */
  download: async (payload, context) => {
    if (context.silent) return;
    if (!payload?.apiId) {
      ElMessage.warning('导出动作没有选择数据源');
      return;
    }
    const { args, argModes } = mergeSpreadArgs(payload);
    const { blob, filename } = await useDataStore().download(
      payload.apiId,
      args,
      argModes,
      String(payload.filename || '').trim() || undefined,
    );
    saveBlobAsFile(blob, String(payload.filename || '').trim() || filename);
  },
  // 消息提示（自检演练时静默）
  message: (payload, context) => {
    if (context.silent) return;
    const handler = (ElMessage as any)[payload.type || 'success'];
    if (typeof handler === 'function') handler(payload.content);
    else ElMessage(payload.content);
  },
  // 重置页面变量：paths 为完整变量路径数组，选到属性级时只重置该属性（默认值见变量面板）；
  // 兼容单值写法 path（可视化编排里手写参数时可能出现）
  resetVariable: (payload) => {
    const paths = Array.isArray(payload.paths) ? payload.paths : payload.path ? [payload.path] : [];
    useVariableStore().resetPaths(paths);
  },
  // 写页面变量：Modal / Drawer 的可见性、表单联动都靠它驱动
  setVariable: (payload) => {
    const path = Array.isArray(payload.path) ? payload.path : String(payload.path || '').trim();
    if (!path || (Array.isArray(path) && !path.length)) return;
    useVariableStore().setValue(path, parseVariableValue(payload.value));
  },
};

/** 单条动作的执行结果回调：自检据此记录「哪条动作失败 / 被跳过」 */
export type ActionResultListener = (
  action: Action,
  result: { outcome: 'ok' | 'failed' | 'skipped'; message?: string },
) => void;

/** 顺序执行动作链；默认异常中断，continueOnError 可继续 */
export async function runActions(
  actions: Action[],
  context: EventContext,
  onActionResult?: ActionResultListener,
): Promise<void> {
  for (const action of actions || []) {
    try {
      const executor = executors[action.type];
      if (!executor) {
        console.warn(`[ActionDispatcher] 未实现的动作类型: ${action.type}`);
        onActionResult?.(action, { outcome: 'skipped', message: `未实现的动作类型: ${action.type}` });
        continue;
      }
      await executor(resolveExpressions(action.params, context), context);
      onActionResult?.(action, { outcome: 'ok' });
    } catch (error) {
      console.error(`[ActionDispatcher] 动作 ${action.type} 执行失败:`, error);
      onActionResult?.(action, {
        outcome: 'failed',
        message: error instanceof Error ? error.message : String(error),
      });
      if (!action.continueOnError) break;
    }
  }
}

/**
 * 由 config.events 生成 `{ onClick, onSearch, ... }` 回调；纯函数，副作用只在 runActions 触发时产生。
 */
export function buildEventHandlers(
  events: EventType[] | undefined,
  dataStore: ReturnType<typeof useDataStore>,
): Record<string, (payload?: any) => Promise<void>> {
  const handlers: Record<string, (payload?: any) => Promise<void>> = {};
  (events || []).forEach((event) => {
    handlers[event.eventName] = (payload?: any) => {
      // 展开整个上下文，别只挑 apis/vars：漏掉 date 会让 `{{ date.startOfMonth(...) }}`
      // 在动作里求值失败，表达式原文直接进请求体
      const context = { ...buildExpressionContext(dataStore.states), $event: payload } as EventContext;
      return runActions(event.actions, context);
    };
  });
  return handlers;
}
