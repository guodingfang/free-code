/**
 * interceptor 规则元数据与序列化 —— 规则 UI 的单一事实源（表单 / 层弹窗 / 入口 / 洋葱视图共用）。
 * 值以文本承载，语义与运行时一致：顶层整数字面量按字符串存（避免 19 位 ID 被舍入）；
 * 含 {{ }} 原样存；其余能 JSON.parse 的按字面量存。when 为单行文本，enabled 默认 true。
 * 分层：types / ops（操作表与校验）/ env（值文本编解码），本文件是序列化与桶导出。
 */
import type { AfterRequestRule, BeforeRequestRule, RequestInterceptors } from '@free-code/types';
import { OP_META, hasValueField, needField, needKey, needMessage, validateRow } from './ops';
import { parseEnvMap, parseValueText, stringifyEnvMap, stringifyValue } from './env';
import type { EditableRow, Phase } from './types';

export * from './types';
export * from './ops';
export * from './env';

/** 规则对象 → 扁平可编辑行（op 不属于该 phase 时回退到该 phase 默认 op） */
export function rowFromRule(phase: Phase, rule: any): EditableRow {
  const meta = OP_META[rule?.op];
  return {
    enabled: rule?.enabled !== false,
    op: meta && meta.phase === phase ? rule.op : phase === 'before' ? 'setHeader' : 'pick',
    key: rule?.key ?? '',
    path: rule?.path ?? '',
    field: rule?.field ?? '',
    value: stringifyValue(rule?.value),
    message: rule?.message ?? '',
    when: rule?.when ?? '',
    valueByEnv: stringifyEnvMap(rule?.valueByEnv),
  };
}

/** 行 → 规则对象；必填缺空或无效时返回 undefined（不落链） */
export function buildRule(row: EditableRow): Record<string, unknown> | undefined {
  const meta = OP_META[row.op];
  if (!meta || validateRow(row)) return undefined;
  const rule: Record<string, unknown> = { op: row.op };
  if (needKey(row.op)) rule.key = row.key.trim();
  if (needField(row.op)) rule.field = row.field.trim();
  if (needMessage(row.op)) rule.message = row.message.trim();
  if (row.path.trim()) rule.path = row.path.trim();
  if (hasValueField(row.op)) rule.value = parseValueText(row.value);
  // 分环境覆盖：普通 op 覆盖 value，fail 覆盖 message（运行时同一套选择逻辑）
  const valueByEnv = parseEnvMap(row.valueByEnv);
  if (valueByEnv && (hasValueField(row.op) || row.op === 'fail')) rule.valueByEnv = valueByEnv;
  if (row.when.trim()) rule.when = row.when.trim();
  if (row.enabled === false) rule.enabled = false;
  return rule;
}

/** 某层拦截器的「启用」规则数（enabled !== false 才算，与运行时一致） */
export function countEnabled(
  interceptors?: RequestInterceptors | null,
  only: 'before' | 'after' | 'all' = 'all',
): number {
  if (!interceptors) return 0;
  const beforeCount = (only === 'after' ? [] : interceptors.before || []).filter(
    (rule) => rule && rule.enabled !== false,
  ).length;
  const afterCount = (only === 'before' ? [] : interceptors.after || []).filter(
    (rule) => rule && rule.enabled !== false,
  ).length;
  return beforeCount + afterCount;
}

/** 某层拦截器全部规则数（含停用；仅用于「已停用」兜底展示） */
export function countAll(interceptors?: RequestInterceptors | null, only: 'before' | 'after' | 'all' = 'all'): number {
  if (!interceptors) return 0;
  const beforeRules = only === 'after' ? [] : interceptors.before || [];
  const afterRules = only === 'before' ? [] : interceptors.after || [];
  return beforeRules.length + afterRules.length;
}

/** 行摘要（列表行展示；截断省略号） */
export function rowSummary(row: EditableRow): string {
  const meta = OP_META[row.op];
  const parts: string[] = [meta?.label ?? row.op];
  const keyValues: string[] = [];
  if (row.key) keyValues.push(row.key);
  if (row.field) keyValues.push(`${row.field}=`);
  if (keyValues.length) parts.push(keyValues.join(' '));
  const value = row.value || row.message;
  if (value) {
    const truncated = value.length > 24 ? value.slice(0, 23) + '…' : value;
    parts.push(truncated);
  }
  return parts.join('  ');
}

/** 序列化一层拦截器（only 裁剪：只保留要编辑的 phase）；空则返回 null */
export function normalizeInterceptors(
  before: EditableRow[],
  after: EditableRow[],
  only: 'before' | 'after' | 'all',
): RequestInterceptors | null {
  const result: RequestInterceptors = {};
  if (only !== 'after') {
    const beforeRules = before.map((rule) => buildRule(rule)).filter(Boolean) as unknown as BeforeRequestRule[];
    if (beforeRules.length) result.before = beforeRules;
  }
  if (only !== 'before') {
    const afterRules = after.map((rule) => buildRule(rule)).filter(Boolean) as unknown as AfterRequestRule[];
    if (afterRules.length) result.after = afterRules;
  }
  return Object.keys(result).length ? result : null;
}
