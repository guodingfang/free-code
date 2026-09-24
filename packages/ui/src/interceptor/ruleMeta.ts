/**
 * interceptor 规则元数据与序列化 —— 请求前置/后置拦截器 UI 的单一事实源。
 *
 * 供 RuleFormDialog（单条规则录入表单）、ConfigDialog（某层拦截器编辑弹窗）、
 * ConfigEntry（一行入口）与 InterceptorOnion（只读摘要）共享，避免三处各自维护 op 表。
 *
 * 值(value)以文本承载，语义与运行时一致（packages/store/modules/interceptors.ts）：
 *   - 内容能被 JSON.parse 的按字面量存（number / boolean / object / array）；
 *   - 含 {{ }} 的表达式原样存字符串；其余按普通字符串常量存。
 * when 条件为单行文本（桶导出组件不承载 monaco CodeEditor）。
 * enabled 开关默认 true；关闭时存 enabled:false（运行时跳过该规则）。
 */
import type { AfterRequestRule, BeforeRequestRule, RequestInterceptors } from '@free-code/types';

export type Phase = 'before' | 'after';

export type RuleField = 'key' | 'path' | 'field' | 'value' | 'message' | 'when';

export interface OpMeta {
  label: string;
  phase: Phase;
  /** 表单按此顺序渲染字段（含 when） */
  fields: RuleField[];
  /** 操作一句话说明（表单弹窗操作下拉下方灰字展示） */
  hint?: string;
  /** 部分字段的定制 label（缺省走 FIELD_LABEL） */
  fieldLabel?: Partial<Record<RuleField, string>>;
  /** 部分字段的定制 placeholder（缺省走 FIELD_PLACEHOLDER） */
  fieldPlaceholder?: Partial<Record<RuleField, string>>;
}

export const OP_META: Record<string, OpMeta> = {
  setHeader: {
    label: '设置请求头',
    phase: 'before',
    fields: ['key', 'value', 'when'],
    fieldLabel: { key: '请求头名' },
    hint: '添加或覆盖请求头；值为 {{ }} 时运行期按 env/变量求值。',
  },
  delHeader: {
    label: '删除请求头',
    phase: 'before',
    fields: ['key', 'when'],
    fieldLabel: { key: '请求头名' },
    hint: '从请求头删除该名称；若外层已 set 同名头，则外层值同时被删除。',
  },
  setParam: {
    label: '设置 Query 参数',
    phase: 'before',
    fields: ['key', 'value', 'when'],
    fieldLabel: { key: '参数名' },
    hint: '添加或覆盖 URL query 参数。',
  },
  delParam: {
    label: '删除 Query 参数',
    phase: 'before',
    fields: ['key', 'when'],
    fieldLabel: { key: '参数名' },
    hint: '删除 URL query 参数。',
  },
  setBody: {
    label: '设置 Body',
    phase: 'before',
    fields: ['path', 'value', 'when'],
    fieldLabel: { path: '嵌套路径' },
    fieldPlaceholder: { path: '如 user.name；留空=整体替换' },
    hint: '对带请求体的方法生效；path 留空则整体替换 body，否则按路径赋值。',
  },
  setTimeout: {
    label: '设置超时(ms)',
    phase: 'before',
    fields: ['value', 'when'],
    hint: '覆盖本次请求超时毫秒数（数字或 {{ }}）。',
  },
  mock: {
    label: 'Mock 短路',
    phase: 'before',
    fields: ['value', 'when'],
    hint: '条件命中即不发请求，value 作为成功 data 直接消费（JSON / {{ }} 均可）。',
  },
  fail: {
    label: 'Fail 短路',
    phase: 'before',
    fields: ['message', 'when'],
    hint: '条件命中即抛错走失败路径；源配了 mockData 时仍按现有语义回退 mock。',
  },
  pick: {
    label: '提取字段',
    phase: 'after',
    fields: ['path', 'when'],
    fieldLabel: { path: '字段路径' },
    fieldPlaceholder: { path: '如 data.list；留空=取 data 本身' },
    hint: '从写入 data 前的响应中按 path 提取（lodash get 语义）。',
  },
  replace: {
    label: '整体替换',
    phase: 'after',
    fields: ['value', 'when'],
    hint: '用求值结果整体替换将写入的 data（ctx.data=当前 data）。',
  },
  setColumn: {
    label: '计算列',
    phase: 'after',
    fields: ['path', 'field', 'value', 'when'],
    fieldLabel: { path: '数组路径', field: '计算列字段' },
    fieldPlaceholder: { path: '留空=data 本身（须为数组）' },
    hint: '对 path 指向的数组（默认 data 本身）每行计算 row[field]=value；行内 ctx 含 row/index。',
  },
};

export const BEFORE_OPS: string[] = Object.keys(OP_META).filter((op) => OP_META[op].phase === 'before');
export const AFTER_OPS: string[] = Object.keys(OP_META).filter((op) => OP_META[op].phase === 'after');

/** 字段缺省 label */
export const FIELD_LABEL: Record<RuleField, string> = {
  key: '名称',
  path: '路径',
  field: '字段',
  value: '值',
  message: '提示文案',
  when: '生效条件',
};

/** 字段缺省 placeholder */
export const FIELD_PLACEHOLDER: Record<RuleField, string> = {
  key: '名称 / key',
  path: '路径',
  field: '字段名',
  value: '值 / {{表达式}} / JSON',
  message: '失败提示',
  when: '留空恒真；支持 {{ }}',
};

/** 取字段展示 label（op 定制优先） */
export function fieldLabel(op: string, field: RuleField): string {
  return OP_META[op]?.fieldLabel?.[field] ?? FIELD_LABEL[field];
}

/** 取字段 placeholder（op 定制优先） */
export function fieldPlaceholder(op: string, field: RuleField): string {
  return OP_META[op]?.fieldPlaceholder?.[field] ?? FIELD_PLACEHOLDER[field];
}

/** 内部可编辑行（扁平表单态；value 存文本） */
export interface EditableRow {
  enabled: boolean;
  op: string;
  key: string;
  path: string;
  field: string;
  value: string;
  message: string;
  when: string;
}

export const emptyRow = (phase: Phase): EditableRow => ({
  enabled: true,
  op: phase === 'before' ? 'setHeader' : 'pick',
  key: '',
  path: '',
  field: '',
  value: '',
  message: '',
  when: '',
});

/** 值文本解析：JSON 字面量按字面量，{{ }} 表达式 / 其余按字符串常量（与运行时一致） */
export function parseValueText(text: string): unknown {
  const trimmed = (text ?? '').trim();
  if (!trimmed) return undefined;
  try {
    return JSON.parse(trimmed);
  } catch {
    return trimmed;
  }
}

export function stringifyValue(value: unknown): string {
  if (value === undefined || value === null) return '';
  if (typeof value === 'string') return value;
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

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
  };
}

export const needKey = (op: string) => ['setHeader', 'delHeader', 'setParam', 'delParam'].includes(op);
export const needField = (op: string) => op === 'setColumn';
export const needMessage = (op: string) => op === 'fail';
export const hasValueField = (op: string) => OP_META[op]?.fields.includes('value') === true;
export const isDelOp = (op: string) => op === 'delHeader' || op === 'delParam';

/** 判断某 op 下某字段是否必填（when / path 永远可选） */
export function isFieldRequired(op: string, field: RuleField): boolean {
  if (field === 'key') return needKey(op);
  if (field === 'field') return needField(op);
  if (field === 'message') return needMessage(op);
  if (field === 'value') return hasValueField(op);
  return false; // path / when 可选
}

/** 行必填缺失时的提示文案；空串 = 通过校验 */
export function validateRow(row: EditableRow): string {
  const meta = OP_META[row.op];
  if (!meta) return '未知操作类型';
  if (needKey(row.op) && !row.key.trim()) return `请填写${fieldLabel(row.op, 'key')}`;
  if (needField(row.op) && !row.field.trim()) return `请填写${fieldLabel(row.op, 'field')}`;
  if (needMessage(row.op) && !row.message.trim()) return '请填写失败提示文案';
  if (hasValueField(row.op) && !row.value.trim()) {
    if (row.op === 'setTimeout') return '请填写超时毫秒数';
    return '请填写值（可 JSON / {{ }} 表达式）';
  }
  return '';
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
