import type { ModuleVariableType } from '@free-code/types';

/**
 * 变量值类型：模块变量走后端四态，页面变量额外支持数组
 * （`PageVariable.type` 是 `any`，数组只在页面侧落库，不影响模块变量契约）。
 */
export type VariableValueType = ModuleVariableType | 'array';

/** 模块变量类型下拉（后端契约只有四态，不要往这里加 array） */
export const VARIABLE_TYPE_OPTIONS: { value: VariableValueType; label: string }[] = [
  { value: 'string', label: '字符串 string' },
  { value: 'number', label: '数字 number' },
  { value: 'boolean', label: '布尔 boolean' },
  { value: 'object', label: '对象 object' },
];

/** 页面变量类型下拉：多一个数组；`hint` 供弹框在选择器下方提示默认值形态 */
export const PAGE_VARIABLE_TYPE_OPTIONS: { value: VariableValueType; label: string; hint: string }[] = [
  { value: 'string', label: '字符串', hint: '任意文本，默认值为空串' },
  { value: 'number', label: '数字', hint: '只能是数字，留空表示不设默认值' },
  { value: 'boolean', label: '布尔', hint: 'true / false，开关切换' },
  { value: 'object', label: '对象', hint: 'JSON 对象，如 {"page":1}' },
  { value: 'array', label: '数组', hint: 'JSON 数组，如 [1,2,3]' },
];

export const VARIABLE_TYPE_LABEL: Record<VariableValueType, string> = {
  string: '字符串',
  number: '数字',
  boolean: '布尔',
  object: '对象',
  array: '数组',
};

export const emptyVariableValueText = (type: VariableValueType): string => {
  if (type === 'boolean') return 'false';
  if (type === 'object') return '{}';
  if (type === 'array') return '[]';
  return '';
};

/** 把默认值文本按类型转成实际值；空文本时 string 保留空串，其余为 undefined */
export const coerceVariableValue = (raw: string, type: VariableValueType): any => {
  if (raw.trim() === '') return type === 'string' ? '' : undefined;
  switch (type) {
    case 'number':
      return Number(raw);
    case 'boolean':
      return raw === 'true' || raw === '1';
    case 'object':
    case 'array':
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
