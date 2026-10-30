export const UNIT_OPTIONS = [
  { label: 'px', value: 'px' },
  { label: '%', value: '%' },
  { label: '原始', value: '__raw__' },
  { label: 'Token', value: '__token__' },
];

export const UNIT_TOKEN = '__token__';
export const UNIT_RAW = '__raw__';

export const LENGTH_PATTERN = /^(-?\d*\.?\d+)([a-z%]*)$/i;

/** 完整数值文本（可负数 / 小数）；"-"、"."、"12." 这类半截输入不匹配 */
export const NUMBER_TEXT_PATTERN = /^-?(?:\d+\.?\d*|\.\d+)$/;

// 只保留数字与一个小数点，半截输入（"-"、"12."）保留，是否写回由调用方用 isNumberText 判断。
export function sanitizeNumberText(value: string): string {
  const negative = value.trimStart().startsWith('-');
  const digits = value.replace(/[^0-9.]/g, '');
  const dotIndex = digits.indexOf('.');
  const integerPart = dotIndex === -1 ? digits : digits.slice(0, dotIndex);
  const decimalPart = dotIndex === -1 ? '' : `.${digits.slice(dotIndex + 1).replace(/\./g, '')}`;
  return `${negative ? '-' : ''}${integerPart}${decimalPart}`;
}

/** 是否是完整数值（半截输入返回 false，避免把 "12."、"−" 写回成非法 CSS 长度） */
export function isNumberText(value: string): boolean {
  return NUMBER_TEXT_PATTERN.test(value);
}

export type InputMode = 'unit' | 'raw' | 'token';

export interface ParsedValue {
  mode: InputMode;
  value: string;
  unit: string;
}

export function parseValue(input: string | number | null | undefined): ParsedValue {
  if (input === null || input === undefined || input === '') {
    return { mode: 'unit', value: '', unit: 'px' };
  }
  if (typeof input === 'number') {
    return { mode: 'unit', value: String(input), unit: 'px' };
  }
  const text = String(input).trim();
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
