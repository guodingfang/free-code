import { describe, expect, it } from 'vitest';
import { parseStyle } from '../../packages/utils/src/parseStyle';
import {
  coerceVariableValue,
  emptyVariableValueText,
  initVariableValueText,
  VARIABLE_TYPE_OPTIONS,
} from '../../packages/utils/src/variable';

describe('parseStyle', () => {
  it('converts a rule body to camelCase CSS properties', () => {
    expect(parseStyle('background: #ff0; font-size: 12px;')).toEqual({ background: '#ff0', fontSize: '12px' });
  });

  it('accepts a wrapped rule / selector and strips comments', () => {
    expect(parseStyle('.freeCode { color: red; /* note */ }')).toEqual({ color: 'red' });
    expect(parseStyle('{ margin: 0 }')).toEqual({ margin: '0' });
  });

  it('returns an empty object for empty input', () => {
    expect(parseStyle('')).toEqual({});
  });
});

describe('variable values', () => {
  it('uses the expected empty text per type', () => {
    expect(emptyVariableValueText('boolean')).toBe('false');
    expect(emptyVariableValueText('object')).toBe('{}');
    expect(emptyVariableValueText('number')).toBe('');
    expect(VARIABLE_TYPE_OPTIONS.map((option) => option.value)).toEqual(['string', 'number', 'boolean', 'object']);
  });

  it('keeps the empty string for string type and yields undefined for the rest', () => {
    expect(coerceVariableValue('', 'string')).toBe('');
    expect(coerceVariableValue('  ', 'number')).toBeUndefined();
  });

  it('coerces each type and falls back to raw text for invalid JSON', () => {
    expect(coerceVariableValue('12.5', 'number')).toBe(12.5);
    expect(coerceVariableValue('true', 'boolean')).toBe(true);
    expect(coerceVariableValue('1', 'boolean')).toBe(true);
    expect(coerceVariableValue('false', 'boolean')).toBe(false);
    expect(coerceVariableValue('{"a":1}', 'object')).toEqual({ a: 1 });
    expect(coerceVariableValue('{oops', 'object')).toBe('{oops');
  });

  it('renders existing values back into editable text', () => {
    expect(initVariableValueText(null, 'boolean')).toBe('false');
    expect(initVariableValueText('', 'object')).toBe('{}');
    expect(initVariableValueText({ a: 1 }, 'object')).toBe('{\n  "a": 1\n}');
    expect(initVariableValueText(3, 'number')).toBe('3');
  });
});
