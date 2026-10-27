import type { ApiArgMode, ApiArgs } from '@free-code/types';

/**
 * 合并「展开对象」参数（事件 callApi 与自动加载共用）。
 *
 * spreadArgs 每项的 value 已由 resolveExpressions 求值，若为普通对象则把它的每个字段
 * 并入请求参数，归置沿用该项的 mode。与显式 args 同名时显式参数优先 —— 逐项配置比整体
 * 展开更具体。非对象（变量不存在 / 是数组或标量）只告警不阻断：展开是可选增强，
 * 不能拖垮整个动作或自动加载队列。
 */
export function mergeSpreadArgs(payload?: ApiArgs | null): {
  args?: Record<string, any>;
  argModes?: Record<string, ApiArgMode>;
} {
  const spreadArgs: ApiArgs['spreadArgs'] = Array.isArray(payload?.spreadArgs) ? payload.spreadArgs : [];
  if (!spreadArgs.length) return { args: payload?.args, argModes: payload?.argModes };
  const args: Record<string, any> = {};
  const argModes: Record<string, ApiArgMode> = {};
  spreadArgs.forEach((spreadArg) => {
    const value = spreadArg?.value;
    if (value === undefined || value === null || value === '') return;
    if (typeof value !== 'object' || Array.isArray(value)) {
      console.warn('[ApiArgs] 展开参数不是普通对象，已忽略：', value);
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
