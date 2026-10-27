import type { ApiArgMode, ApiArgs } from '@free-code/types';

/** 参数行草稿：参数名留空 = 展开对象 */
export interface ApiArgRow {
  key: string;
  value: string;
  mode: ApiArgMode;
}

/** 绑定候选：变量/表单字段/数据源，插入生成 {{ ... }} 表达式 */
export interface BindingCandidate {
  label: string;
  expr: string;
  group: string;
}

/** 请求方法 → 参数默认归置通道（GET→query，其余→body） */
export function apiArgDefaultMode(method?: string): ApiArgMode {
  return /^get$/i.test(method || 'GET') ? 'query' : 'body';
}

/** 参数值字符串 → JS 值（数字/布尔/null/JSON 对象/数组自动转换，{{ }} 表达式原样保留） */
export const parseArgValue = (value: string): any => {
  const trimmed = (value || '').trim();
  if (!trimmed) return '';
  if (trimmed.includes('{{')) return value;
  if (trimmed === 'true') return true;
  if (trimmed === 'false') return false;
  if (trimmed === 'null') return null;
  if (trimmed !== '' && !Number.isNaN(Number(trimmed))) return Number(trimmed);
  if ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
    try {
      return JSON.parse(trimmed);
    } catch {
      return value;
    }
  }
  return value;
};

/** JS 值 → 参数值字符串（供编辑回显） */
export const stringifyArg = (value: any): string => {
  if (typeof value === 'string') return value;
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
};

/** 取文本中最后一个出现的绑定表达式（用于「选择变量」下拉回显），无则返回空串 */
export const findPickedExpr = (text: string, candidates: BindingCandidate[]): string => {
  const searchText = text || '';
  let picked = '';
  let bestIndex = -1;
  candidates.forEach((candidate) => {
    const index = searchText.indexOf(candidate.expr);
    if (index >= 0 && index > bestIndex) {
      bestIndex = index;
      picked = candidate.expr;
    }
  });
  return picked;
};

/**
 * 变量引用表达式：路径段是标识符用点号（searchParams.name），
 * 其余（中文/空格/特殊字符等）用括号下标，避免 vars.2 被解析成 0.2。
 * 与 `@free-code/ui/interceptor` 的 varExpr 同规则，但这里支持对象变量路径，故单独实现。
 */
export const varExpr = (name: string) =>
  `{{ vars${name
    .split('.')
    .map((segment) => (/^[A-Za-z_$][\w$]*$/.test(segment) ? `.${segment}` : `[${JSON.stringify(segment)}]`))
    .join('')} }}`;

/** 遍历元素树（含 slots），收集所有表单项的 formItem.name */
export const collectFormFields = (elements: any[], elementsMap: Record<string, any>): Set<string> => {
  const names = new Set<string>();
  const walk = (list: any[]) => {
    list.forEach((element) => {
      const name = elementsMap[element.id]?.config?.props?.formItem?.name;
      if (name) names.add(name);
      if (element.elements?.length) walk(element.elements);
      element.slots?.forEach((slot: any) => slot.elements?.length && walk(slot.elements));
    });
  };
  walk(elements);
  return names;
};

/** ApiArgs → 编辑器行（事件动作回填 / 自动加载参数回填共用） */
export function apiArgsToRows(params?: ApiArgs | null, defaultMode: ApiArgMode = 'query'): ApiArgRow[] {
  const rows: ApiArgRow[] = [];
  const modes = params?.argModes || {};
  Object.entries(params?.args || {}).forEach(([key, value]) => {
    rows.push({ key, value: stringifyArg(value), mode: (modes[key] as ApiArgMode) || defaultMode });
  });
  (params?.spreadArgs || []).forEach((spreadArg) => {
    rows.push({
      key: '',
      value: stringifyArg(spreadArg?.value),
      mode: spreadArg?.mode || defaultMode,
    });
  });
  return rows;
}

/** 编辑器行 → ApiArgs（事件动作保存 / 自动加载参数保存共用） */
export function rowsToApiArgs(rows: ApiArgRow[], defaultMode: ApiArgMode = 'query'): ApiArgs {
  const args: Record<string, any> = {};
  const argModes: Record<string, ApiArgMode> = {};
  const spreadArgs: Array<{ value: any; mode?: ApiArgMode }> = [];
  (rows || []).forEach((argRow) => {
    const key = (argRow.key || '').trim();
    // 参数名留空 = 展开对象：值在运行期求值后，每个字段成为一个请求参数
    if (!key) {
      if (!(argRow.value || '').trim()) return;
      spreadArgs.push({ value: parseArgValue(argRow.value), mode: argRow.mode || defaultMode });
      return;
    }
    args[key] = parseArgValue(argRow.value);
    argModes[key] = argRow.mode || defaultMode;
  });
  const result: ApiArgs = { args, argModes };
  if (spreadArgs.length) result.spreadArgs = spreadArgs;
  return result;
}

/** 是否配置了任何动态参数（显式参数或展开对象；只有 argModes 不算） */
export function hasApiArgs(params?: ApiArgs | null): boolean {
  if (!params) return false;
  return Object.keys(params.args || {}).length > 0 || (params.spreadArgs?.length || 0) > 0;
}
