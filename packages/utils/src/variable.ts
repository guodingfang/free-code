import type { ModuleVariableType } from '@free-code/types';

/** 变量值类型（页面变量 / 模块变量共用同一组字面量） */
export type VariableValueType = ModuleVariableType;

/** 类型下拉选项，文案与既有弹窗保持一致 */
export const VARIABLE_TYPE_OPTIONS: { value: VariableValueType; label: string }[] = [
  { value: 'string', label: '字符串 string' },
  { value: 'number', label: '数字 number' },
  { value: 'boolean', label: '布尔 boolean' },
  { value: 'object', label: '对象 object' },
];

/** 类型短标签（标签展示用） */
export const VARIABLE_TYPE_LABEL: Record<VariableValueType, string> = {
  string: '字符串',
  number: '数字',
  boolean: '布尔',
  object: '对象',
};

/** 切换类型后默认值控件的初始文本 */
export const emptyVariableValueText = (type: VariableValueType): string =>
  type === 'boolean' ? 'false' : type === 'object' ? '{}' : '';

/** 把默认值文本按类型转成实际值；空文本时 string 保留空串，其余为 undefined */
export const coerceVariableValue = (raw: string, type: VariableValueType): any => {
  if (raw.trim() === '') return type === 'string' ? '' : undefined;
  switch (type) {
    case 'number':
      return Number(raw);
    case 'boolean':
      return raw === 'true' || raw === '1';
    case 'object':
      try {
        return JSON.parse(raw);
      } catch {
        return raw;
      }
    default:
      return raw;
  }
};

/** 把已有值转成编辑态文本：布尔缺省 false、对象缺省 {}、对象值缩进 2 空格 */
export const initVariableValueText = (raw: unknown, type: VariableValueType): string => {
  if (raw == null || raw === '') return emptyVariableValueText(type);
  if (typeof raw === 'object') return JSON.stringify(raw, null, 2);
  return String(raw);
};
