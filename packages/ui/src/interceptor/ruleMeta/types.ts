import type { EnvKey } from '@free-code/types';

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
