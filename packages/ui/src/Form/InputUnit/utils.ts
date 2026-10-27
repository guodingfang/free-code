export const UNIT_OPTIONS = [
  { label: 'px', value: 'px' },
  { label: '%', value: '%' },
  { label: '原始', value: '__raw__' },
  { label: 'Token', value: '__token__' },
];

export const UNIT_TOKEN = '__token__';
export const UNIT_RAW = '__raw__';

export const LENGTH_PATTERN = /^(-?\d*\.?\d+)([a-z%]*)$/i;

export type InputMode = 'unit' | 'raw' | 'token';

export interface ParsedValue {
  mode: InputMode;
  value: string;
  unit: string;
}

/** 把外部值拆成「数值 + 单位」「原始值」「Token 引用」三种输入模式 */
export function parseValue(input: string | number | null | undefined): ParsedValue {
  if (input === null || input === undefined || input === '') {
    return { mode: 'unit', value: '', unit: 'px' };
  }
  if (typeof input === 'number') {
    return { mode: 'unit', value: String(input), unit: 'px' };
  }
  const text = String(input).trim();
  // Token 引用：整体作为值，不再拆单位
  if (text.startsWith('var(')) {
    return { mode: 'token', value: text, unit: '' };
  }
  const match = text.match(LENGTH_PATTERN);
  if (match) {
    return { mode: 'unit', value: match[1], unit: match[2] || 'px' };
  }
  // auto / inherit / calc(...) 等交给用户原样维护
  return { mode: 'raw', value: text, unit: '' };
}
