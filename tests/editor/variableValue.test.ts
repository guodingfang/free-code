import { describe, expect, it } from 'vitest';
import {
  describeDraftValue,
  emptyDraftValue,
  fromDraftValue,
  isJsonValueType,
  toDraftValue,
  validateDraftValue,
} from '../../apps/editor/src/views/editor/components/LeftPanel/components/PageVar/variableValue';

describe('isJsonValueType', () => {
  it('只有对象和数组走代码编辑器', () => {
    expect(isJsonValueType('object')).toBe(true);
    expect(isJsonValueType('array')).toBe(true);
    expect(isJsonValueType('string')).toBe(false);
    expect(isJsonValueType('number')).toBe(false);
    expect(isJsonValueType('boolean')).toBe(false);
  });
});

describe('emptyDraftValue', () => {
  it('每种类型给出与控件匹配的空值', () => {
    expect(emptyDraftValue('string')).toBe('');
    expect(emptyDraftValue('number')).toBeUndefined();
    expect(emptyDraftValue('boolean')).toBe(false);
    expect(emptyDraftValue('object')).toBe('{}');
    expect(emptyDraftValue('array')).toBe('[]');
  });
});

describe('toDraftValue', () => {
  it('布尔给 boolean，数字给 number，开关与数字框才拿得到原生值', () => {
    expect(toDraftValue(true, 'boolean')).toBe(true);
    expect(toDraftValue('false', 'boolean')).toBe(false);
    expect(toDraftValue(42, 'number')).toBe(42);
    expect(toDraftValue('42', 'number')).toBe(42);
  });

  it('数字非数字文本收敛成 undefined（= 不设默认值）', () => {
    expect(toDraftValue('abc', 'number')).toBeUndefined();
    expect(toDraftValue('', 'number')).toBeUndefined();
  });

  it('对象 / 数组转 2 空格缩进的 JSON 文本', () => {
    expect(toDraftValue({ page: 1 }, 'object')).toBe('{\n  "page": 1\n}');
    expect(toDraftValue([1, 2], 'array')).toBe('[\n  1,\n  2\n]');
  });

  it('对象 / 数组缺省给空形态，字符串保留原样', () => {
    expect(toDraftValue(undefined, 'object')).toBe('{}');
    expect(toDraftValue(undefined, 'array')).toBe('[]');
    expect(toDraftValue('hello', 'string')).toBe('hello');
    expect(toDraftValue(null, 'string')).toBe('');
  });
});

describe('fromDraftValue', () => {
  it('保存时按类型收敛成真实值', () => {
    expect(fromDraftValue(true, 'boolean')).toBe(true);
    expect(fromDraftValue(3.5, 'number')).toBe(3.5);
    expect(fromDraftValue('text', 'string')).toBe('text');
    expect(fromDraftValue('{"page":1}', 'object')).toEqual({ page: 1 });
    expect(fromDraftValue('[1,2]', 'array')).toEqual([1, 2]);
  });

  it('数字留空保存为 undefined，字符串留空保存为空串', () => {
    expect(fromDraftValue(undefined, 'number')).toBeUndefined();
    expect(fromDraftValue('', 'string')).toBe('');
  });

  it('JSON 文本为空时给该类型的空形态', () => {
    expect(fromDraftValue('', 'object')).toEqual({});
    expect(fromDraftValue('', 'array')).toEqual([]);
  });
});

describe('validateDraftValue', () => {
  it('数组类型拒绝对象、对象类型拒绝数组', () => {
    expect(validateDraftValue('{"a":1}', 'array')).toContain('要求默认值是数组');
    expect(validateDraftValue('[1]', 'object')).toContain('要求默认值是对象');
  });

  it('JSON 语法错误给出可读原因', () => {
    expect(validateDraftValue('{bad json', 'object')).toContain('JSON 格式有误');
  });

  it('合法值放行', () => {
    expect(validateDraftValue('{"a":1}', 'object')).toBeNull();
    expect(validateDraftValue('[1,2]', 'array')).toBeNull();
    expect(validateDraftValue('[]', 'array')).toBeNull();
    expect(validateDraftValue(12, 'number')).toBeNull();
    expect(validateDraftValue('任意文本', 'string')).toBeNull();
    expect(validateDraftValue(true, 'boolean')).toBeNull();
  });

  it('数字类型留空放行、非数字文本拦截', () => {
    expect(validateDraftValue(undefined, 'number')).toBeNull();
    expect(validateDraftValue('abc', 'number')).toContain('必须是数字');
  });

  it('JSON 类留空放行（保存时落空形态）', () => {
    expect(validateDraftValue('', 'object')).toBeNull();
    expect(validateDraftValue('   ', 'array')).toBeNull();
  });
});

describe('describeDraftValue', () => {
  it('压缩展示最终会保存的值', () => {
    expect(describeDraftValue('{\n  "a": 1\n}', 'object')).toBe('{"a":1}');
    expect(describeDraftValue('[1,2]', 'array')).toBe('[1,2]');
    expect(describeDraftValue('hi', 'string')).toBe('"hi"');
    expect(describeDraftValue(true, 'boolean')).toBe('true');
    expect(describeDraftValue(1.5, 'number')).toBe('1.5');
  });

  it('空值与非数字给出明确说明', () => {
    expect(describeDraftValue('', 'string')).toBe('空字符串');
    expect(describeDraftValue(undefined, 'number')).toBe('未设置默认值');
    expect(describeDraftValue('', 'object')).toBe('未设置默认值');
    expect(describeDraftValue('{bad', 'object')).toBe('JSON 尚不合法');
  });
});
