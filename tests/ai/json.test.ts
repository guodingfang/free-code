import { describe, expect, it } from 'vitest';
import {
  extractJsonRecord,
  extractJsonValue,
  isPlainRecord,
  parseJsonText,
  pickText,
} from '../../packages/ai/src/json';

describe('isPlainRecord', () => {
  it('accepts objects only', () => {
    expect(isPlainRecord({})).toBe(true);
    expect(isPlainRecord([])).toBe(false);
    expect(isPlainRecord(null)).toBe(false);
    expect(isPlainRecord('x')).toBe(false);
  });
});

describe('pickText', () => {
  it('returns the first non-empty trimmed string', () => {
    expect(pickText(undefined, '  ', ' 说明 ', '后面')).toBe('说明');
    expect(pickText(null, 1, {})).toBe('');
  });
});

describe('parseJsonText', () => {
  it('returns undefined for invalid JSON', () => {
    expect(parseJsonText('{')).toBeUndefined();
    expect(parseJsonText('{"a":1}')).toEqual({ a: 1 });
  });
});

describe('extractJsonValue', () => {
  it('reads a fenced block, preferring the first fence', () => {
    expect(extractJsonValue('说明\n```json\n{"a":1}\n```\n结束')).toEqual({ a: 1 });
  });

  it('falls back to the first object slice in prose', () => {
    expect(extractJsonValue('结果如下：{"a":{"b":2}} 以上')).toEqual({ a: { b: 2 } });
  });

  it('parses a direct array and a fenced array', () => {
    expect(extractJsonValue('[1,2]')).toEqual([1, 2]);
    expect(extractJsonValue('```\n[{"a":1}]\n```')).toEqual([{ a: 1 }]);
  });

  it('returns undefined for empty or non-JSON text', () => {
    expect(extractJsonValue('')).toBeUndefined();
    expect(extractJsonValue('没有结构')).toBeUndefined();
  });
});

describe('extractJsonRecord', () => {
  it('returns null for arrays', () => {
    expect(extractJsonRecord('[1]')).toBeNull();
    expect(extractJsonRecord('{"a":1}')).toEqual({ a: 1 });
  });
});
