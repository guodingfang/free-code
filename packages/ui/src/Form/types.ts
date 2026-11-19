export interface FormSchemaItem {
  /** 对应 form[value] */
  value: string;
  label?: string;
  /**
   * 标签旁的说明：渲染成 label 后的问号图标 + 悬浮提示。
   * 用它替代控件下方的小字说明（弹框里小字一多就显得脏，且会挤掉控件宽度）。
   */
  hint?: string;
  /**
   * 控件类型：input / textarea / select / radio / radio-button / cascader / datePicker / switch / color / number / icon；
   * icon 走 IconPicker，`props` 可透传 prefix / icons / autoFetch / pageSize。
   */
  type?: string;
  /** 自动生成 required 校验规则 */
  required?: boolean;
  /** 附加规则会追加在 required 之后 */
  rules?: any[];
  width?: string;
  hidden?: boolean;
  /** 区间字段分组（如 起止时间 / 起止金额） */
  isGroup?: boolean;
  children?: FormSchemaItem[];
  separator?: string;
  options?: Array<{ label: any; value: any; props?: Record<string, any> }>;
  /** 透传给控件并覆盖默认值（如 clearable / disabled） */
  props?: Record<string, any>;
  change?: (...args: any[]) => void;
  calendarChange?: (...args: any[]) => void;
  /** input 的后缀单位（如 px / %） */
  unit?: string;
  /** placeholder 是否带上 label（"请输入xxx" / "请选择xxx"） */
  fullPlaceholder?: boolean;
  /** 优先于自动生成的 placeholder */
  placeholder?: string;
  [key: string]: any;
}

export type FormSchema = FormSchemaItem[];
