import type { ConfigType } from '@free-code/types';
import { runStructureScript } from '@free-code/utils';
import { cloneDeep } from 'lodash-es';

/**
 * 结构脚本（TablePro.columnsScript / ChartPro.gridsScript）的运行时接入。
 *
 * 在 `resolveConfig` 的数据注入与表达式求值之后执行：此时 props.data 已注入、
 * columns / grids 里的 {{ }} 已解析，脚本拿到的 base 就是「最终可视化配置」。
 * 脚本结果写回 props.columns / props.grids，后续组件里的取数、显隐过滤照常生效。
 *
 * 任何失败（语法 / 运行 / 返回非数组）都只 warn 一次并保留 base，不让渲染链抛错。
 */

/** 脚本 key → 它产出的 props key，以及控制是否执行的开关 key */
const STRUCTURE_TARGETS = [
  { scriptKey: 'columnsScript', valueKey: 'columns', enabledKey: 'columnsScriptEnabled' },
  { scriptKey: 'gridsScript', valueKey: 'grids', enabledKey: 'gridsScriptEnabled' },
] as const;

export interface StructureScripts {
  columnsScript?: string;
  gridsScript?: string;
  columnsScriptEnabled?: boolean;
  gridsScriptEnabled?: boolean;
}

/** 同一段源码的同一个错误只 warn 一次，避免响应式重算刷屏 */
const warnedErrors = new Set<string>();

const warnOnce = (cacheKey: string, message: string) => {
  if (warnedErrors.has(cacheKey)) return;
  warnedErrors.add(cacheKey);
  console.warn(`[structure-script] ${message}`);
};

/** 与 TablePro / ChartPro 运行时同口径：返回本身就是数组就用它，否则按 dataField 取字段 */
export function extractRows(data: unknown, dataField: string): any[] | undefined {
  if (Array.isArray(data)) return data;
  if (dataField && data && typeof data === 'object') {
    const value = (data as Record<string, any>)[dataField];
    if (Array.isArray(value)) return value;
  }
  return undefined;
}

/**
 * 逐个执行已启用的结构脚本，把结果写回 config.props。
 *
 * @param config      已做数据注入 / 表达式求值的 config（就地修改 props.columns / props.grids）
 * @param scripts     从 props 里摘出来的脚本源码与启停开关（`*ScriptEnabled === false` = 停用）
 * @param baseContext buildExpressionContext 的结果（vars / apis）
 */
export function applyStructureScripts(
  config: ConfigType,
  scripts: StructureScripts,
  baseContext: Record<string, any>,
): void {
  const props = (config.props || {}) as Record<string, any>;
  config.props = props;

  STRUCTURE_TARGETS.forEach(({ scriptKey, valueKey, enabledKey }) => {
    // 停用（enabled === false）→ 整段跳过：脚本源码保留在 props 里，只是不执行
    if (scripts[enabledKey] === false) return;
    const source = String(scripts[scriptKey] ?? '').trim();
    if (!source) return;

    const base = Array.isArray(props[valueKey]) ? props[valueKey] : [];
    const data = props.data;
    const dataField = String(props.dataField ?? '').trim();
    const rows = extractRows(data, dataField);

    const { value, error } = runStructureScript(source, {
      vars: baseContext.vars || {},
      apis: baseContext.apis || {},
      data,
      // 行数组给副本：脚本里 sort / push 不该污染 dataStore 里的接口数据
      rows: rows ? [...rows] : undefined,
      // base 也给副本：脚本可能先就地改 base 再抛错，回退必须回退到未污染的配置
      base: cloneDeep(base),
      props,
    });

    if (error) {
      warnOnce(`${valueKey}:${source}:${error.message}`, `${scriptKey}: ${error.message}（已回落到可视化配置）`);
      return;
    }
    props[valueKey] = value;
  });
}
