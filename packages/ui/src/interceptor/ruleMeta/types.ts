import type { EnvKey } from '@free-code/types';

export type Phase = 'before' | 'after';

export type RuleField = 'key' | 'path' | 'field' | 'value' | 'message' | 'when';

/**
 * 值来源类型（「值类型」分段按钮的选项）：三者落盘都是同一份文本，区别只在表单给什么控件。
 */
export type ValueSource = 'const' | 'expr' | 'storage';

/**
 * 存储读取方式：存储只能放字符串，写对象 / 数组时约定先 `JSON.stringify`。
 * auto → `.value(k)`：能解析成对象 / 数组就还原，其余原样返回字符串；
 * text → `.getItem(k)` 原样字符串；json → `.json(k)` 强制按 JSON 解析；
 * list → `.list(k, sep)` 数组按分隔符拼成文本（非数组原样返回，不抛）。
 */
export type StorageMode = 'auto' | 'text' | 'json' | 'list';

/** 存储读取引用（storage 类型的表单态；key 由用户填，不预设假 key） */
export interface StorageRef {
  kind: 'sessionStorage' | 'localStorage';
  key: string;
  mode: StorageMode;
  /**
   * 数组拼接符（仅 `mode: 'list'` 有效，默认 `,`）。
   * 供 `tenantIdList: a,b,c` 这类「后端要逗号串、浏览器里存的是 JSON 数组」的头使用。
   */
  join?: string;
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
