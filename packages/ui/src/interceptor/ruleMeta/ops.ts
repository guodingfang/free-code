import type { EditableRow, OpMeta, Phase, RuleField, ValueSource } from './types';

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
    // 超时是个毫秒数，从存储里读一个数字没有意义 —— 只给常量 / 表达式
    valueSources: ['const', 'expr'],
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

/** 取字段展示 placeholder（op 定制优先） */
export function fieldPlaceholder(op: string, field: RuleField): string {
  return OP_META[op]?.fieldPlaceholder?.[field] ?? FIELD_PLACEHOLDER[field];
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
  valueByEnv: {},
});

export const needKey = (op: string) => ['setHeader', 'delHeader', 'setParam', 'delParam'].includes(op);
export const needField = (op: string) => op === 'setColumn';
export const needMessage = (op: string) => op === 'fail';
export const hasValueField = (op: string) => OP_META[op]?.fields.includes('value') === true;
export const isDelOp = (op: string) => op === 'delHeader' || op === 'delParam';

/** 该 op 的 value 可选来源（表单「值类型」分段按钮的选项集） */
export const valueSources = (op: string): ValueSource[] => OP_META[op]?.valueSources ?? ['const', 'expr', 'storage'];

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
