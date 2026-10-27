/**
 * interceptor 规则元数据与序列化 —— 请求前置/后置拦截器 UI 的单一事实源。
 *
 * 供 RuleFormDialog（单条规则录入表单）、ConfigDialog（某层拦截器编辑弹窗）、
 * ConfigEntry（一行入口）与 InterceptorOnion（只读摘要）共享，避免三处各自维护 op 表。
 *
 * 值(value)以文本承载，语义与运行时一致（packages/store/modules/interceptors.ts）：
 *   - 顶层整数字面量按字符串存（避免 19 位 ID 被 JSON.parse 舍入）；
 *   - 含 {{ }} 的表达式原样存字符串；其余能被 JSON.parse 的按字面量存（boolean / object / array 等）。
 * when 条件为单行文本（桶导出组件不承载 monaco CodeEditor）。
 * enabled 开关默认 true；关闭时存 enabled:false（运行时跳过该规则）。
 */
import {
  ENV_KEYS,
  type AfterRequestRule,
  type BeforeRequestRule,
  type EnvKey,
  type RequestInterceptors,
} from '@free-code/types';

export type Phase = 'before' | 'after';

export type RuleField = 'key' | 'path' | 'field' | 'value' | 'message' | 'when';

/**
 * 值来源类型 —— 表单上「值类型」那一排分段按钮的选项。
 * 三者**落盘都是同一份文本**（见 parseValueText），区别只在表单给什么控件：
 *   - const   普通输入框，原样发出（JSON 字面量或普通字符串）
 *   - expr    代码编辑器，运行期按 {{ }} 求值
 *   - storage session/local 选择 + key，生成只读读取表达式
 */
export type ValueSource = 'const' | 'expr' | 'storage';

/** 存储读取引用（storage 类型的表单态；key 由用户填，不预设假 key） */
export interface StorageRef {
  kind: 'sessionStorage' | 'localStorage';
  key: string;
  /** true → 生成 .json(key)（按 JSON 解析）；false → .getItem(key)（取字符串） */
  asJson: boolean;
}

export interface OpMeta {
  label: string;
  phase: Phase;
  /** 表单按此顺序渲染字段（含 when） */
  fields: RuleField[];
  /** 该 op 的 value 允许哪些来源；缺省三种都可选 */
  valueSources?: ValueSource[];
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
  /** 分环境取值（文本态；键存在 = 覆盖，空文本不落键 = 继承 value / message） */
  valueByEnv: Partial<Record<EnvKey, string>>;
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

const NUMBER_LITERAL_RE = /^-?\d+(\.\d+)?([eE][+-]?\d+)?/;

/**
 * 把「超出安全整数范围」的整数字面量改写成字符串字面量，供 JSON.parse 使用。
 *
 * 19 位的雪花 ID（如 tenantid=1955895446807285762）超出 Number.MAX_SAFE_INTEGER，
 * JSON.parse 会静默舍入成 1955895446807285800 —— 配在请求头上就是「值填对了，
 * 发出去是另一个数」，且没有任何报错。这类值在拦截器里只当字符串用（setHeader
 * 本来就走 String()），保留字面文本才符合用户意图。
 *
 * 只扫描字符串之外的部分：字符串内部原样保留，否则会破坏 JSON 结构。
 */
function quoteUnsafeIntegers(text: string): string {
  let result = '';
  let index = 0;
  let inString = false;
  while (index < text.length) {
    const char = text[index];
    if (inString) {
      result += char;
      if (char === '\\') {
        result += text[index + 1] ?? '';
        index += 2;
        continue;
      }
      if (char === '"') inString = false;
      index += 1;
      continue;
    }
    if (char === '"') {
      inString = true;
      result += char;
      index += 1;
      continue;
    }
    if (char === '-' || (char >= '0' && char <= '9')) {
      const numberMatch = NUMBER_LITERAL_RE.exec(text.slice(index));
      if (numberMatch) {
        const literal = numberMatch[0];
        // 只处理纯整数：小数 / 科学计数法本来就按浮点语义，不该变成字符串
        const isInteger = !literal.includes('.') && !/[eE]/.test(literal);
        result += isInteger && !Number.isSafeInteger(Number(literal)) ? `"${literal}"` : literal;
        index += literal.length;
        continue;
      }
    }
    result += char;
    index += 1;
  }
  return result;
}

/** 顶层纯整数字面量：直接按字符串保存，不参与 JSON 的数字转换 */
const BARE_INTEGER_RE = /^-?\d+$/;

/** 值文本解析：整数字面量按字符串，JSON 字面量按字面量，{{ }} 表达式 / 其余按字符串常量 */
export function parseValueText(text: string): unknown {
  const trimmed = (text ?? '').trim();
  if (!trimmed) return undefined;
  // 顶层整数一律存字符串：19 位雪花 ID 超出 Number.MAX_SAFE_INTEGER，JSON.parse 会静默
  // 舍入（…5762 → …5800）；而请求头 / query 最终本来就是字符串，当数字用没有任何收益。
  // 小数与科学计数法仍按数字解析 —— 它们确实是数值，且不存在整数精度问题。
  if (BARE_INTEGER_RE.test(trimmed)) return trimmed;
  try {
    return JSON.parse(quoteUnsafeIntegers(trimmed));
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

/**
 * 分环境值 → 文本（raw JSON → 可编辑文本）。
 *
 * 与 stringifyValue 的差别是必须能**无损往返**：显式 `''` 要写成 `""`、`null` 要写成 `null`，
 * 否则再次打开表单时会被当成「未覆盖」或改型。字符串做一次 parseValueText 往返校验，
 * 会被改型（如 `"null"`、`"1.5"`、带首尾空格）时改用 JSON 字符串字面量保原样。
 */
export function stringifyEnvValue(value: unknown): string {
  if (value === null) return 'null';
  if (typeof value === 'string') return parseValueText(value) === value ? value : JSON.stringify(value);
  return stringifyValue(value);
}

/** 分环境 raw 映射 → 文本映射（未知环境键原样保留，UI 只渲染 ENV_KEYS） */
export function stringifyEnvMap(source?: Record<string, unknown> | null): Partial<Record<EnvKey, string>> {
  const result: Partial<Record<EnvKey, string>> = {};
  if (!source || typeof source !== 'object' || Array.isArray(source)) return result;
  Object.keys(source).forEach((key) => {
    if (source[key] !== undefined) result[key as EnvKey] = stringifyEnvValue(source[key]);
  });
  return result;
}

/** 文本映射 → 分环境 raw 映射；留空 = 不覆盖，全部留空返回 undefined（不落键） */
export function parseEnvMap(source?: Partial<Record<EnvKey, string>> | null): Record<string, unknown> | undefined {
  const result: Record<string, unknown> = {};
  Object.keys(source || {}).forEach((key) => {
    const text = source?.[key as EnvKey];
    if (typeof text !== 'string' || !text.trim()) return;
    result[key] = parseValueText(text);
  });
  return Object.keys(result).length ? result : undefined;
}

/** 实际被覆盖的环境（按 ENV_KEYS 顺序；供徽标 / tooltip） */
export function envOverrideKeys(source?: Partial<Record<EnvKey, unknown>> | null): EnvKey[] {
  if (!source || typeof source !== 'object' || Array.isArray(source)) return [];
  return ENV_KEYS.filter((env) => Object.prototype.hasOwnProperty.call(source, env) && source[env] !== undefined);
}

/** 生成存储读取表达式；key 用 JSON.stringify 转义，含引号 / 反斜杠也不会写坏表达式 */
export function storageExpr(ref: StorageRef): string {
  const method = ref.asJson ? 'json' : 'getItem';
  return `{{ ${ref.kind}.${method}(${JSON.stringify(ref.key)}) }}`;
}

/**
 * 存储读取表达式的反向解析（表单打开时用它把落盘文本还原成「值类型 = 存储」）。
 * 只认 storageExpr 生成的那一种形状 —— 手写的等价写法（单引号、变量拼 key）解析不出来，
 * 会落回「表达式」类型，值文本原样保留，不会丢内容。
 */
const STORAGE_EXPR_RE = /^\{\{\s*(sessionStorage|localStorage)\.(getItem|json)\(\s*("(?:[^"\\]|\\.)*")\s*\)\s*\}\}$/;

export function parseStorageExpr(text: string): StorageRef | null {
  const hit = STORAGE_EXPR_RE.exec((text ?? '').trim());
  if (!hit) return null;
  try {
    return {
      kind: hit[1] as StorageRef['kind'],
      asJson: hit[2] === 'json',
      key: JSON.parse(hit[3]),
    };
  } catch {
    return null;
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
    valueByEnv: stringifyEnvMap(rule?.valueByEnv),
  };
}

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
