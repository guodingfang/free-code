/** 表单项 Schema 配置（一个对象描述一个表单项） */
export interface FormSchemaItem {
  /** 表单字段 key，对应 form[value] */
  value: string;
  /** 表单项 label */
  label?: string;
  /**
   * 控件类型：
   * input / textarea / select / radio / radio-button / cascader / datePicker / switch / color / number / icon
   * （icon 为图标选择器，见 IconPicker；`props` 可透传 prefix / icons / autoFetch / pageSize）
   */
  type?: string;
  /** 是否必填（自动生成 required 校验规则） */
  required?: boolean;
  /** 附加校验规则（Element Plus rules，会追加在 required 之后） */
  rules?: any[];
  /** 表单项宽度 */
  width?: string;
  /** 是否隐藏该表单项 */
  hidden?: boolean;
  /** 是否分组（区间字段，如 起止时间 / 起止金额） */
  isGroup?: boolean;
  /** 分组子项 */
  children?: FormSchemaItem[];
  /** 分组子项之间的分隔符，默认「至」 */
  separator?: string;
  /** 选项（select / radio / switch 等） */
  options?: Array<{ label: any; value: any; props?: Record<string, any> }>;
  /** 透传给控件本身的其他 props（如 clearable / disabled），会覆盖默认值 */
  props?: Record<string, any>;
  /** change 事件回调 */
  change?: (...args: any[]) => void;
  /** datePicker 的 calendar-change 事件回调 */
  calendarChange?: (...args: any[]) => void;
  /** input 的后缀单位（如 px / %） */
  unit?: string;
  /** placeholder 是否带上 label，默认 true（"请输入xxx" / "请选择xxx"） */
  fullPlaceholder?: boolean;
  /** 自定义占位文案，优先于自动生成的 placeholder */
  placeholder?: string;
  /** 允许扩展其他任意属性 */
  [key: string]: any;
}

/** 表单 Schema，即表单项列表 */
export type FormSchema = FormSchemaItem[];
