import type { ApiArgMode, ApiArgs } from '@free-code/types';

/**
 * 合并「展开对象」参数（事件 callApi 与自动加载共用）。value 已求值，普通对象逐字段并入，
 * 沿用该项 mode；显式 args 优先。非对象只告警不阻断 —— 展开是可选增强。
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
