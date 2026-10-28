import { describe, expect, it } from 'vitest';
import { extractListLoose, extractListStrict } from '../../packages/components/src/Scene/shared/apiData';

describe('extractListStrict (TablePro)', () => {
  it('accepts a bare array', () => {
    expect(extractListStrict([{ id: 1 }])).toEqual([{ id: 1 }]);
  });

  it('accepts dataField only when it resolves to an array', () => {
    expect(extractListStrict({ rows: [1, 2] }, 'rows')).toEqual([1, 2]);
    expect(extractListStrict({ rows: 'not-an-array' }, 'rows')).toBeUndefined();
    expect(extractListStrict({ rows: [1] })).toBeUndefined();
  });

  it('rejects non-object payloads without a usable field', () => {
    expect(extractListStrict('text', 'rows')).toBeUndefined();
    expect(extractListStrict(null, 'rows')).toBeUndefined();
    expect(extractListStrict(undefined)).toBeUndefined();
  });
});

describe('extractListLoose (ChartPro)', () => {
  it('accepts a bare array', () => {
    expect(extractListLoose([1, 2])).toEqual([1, 2]);
  });

  it('returns whatever dataField holds, leaving the array check to the caller', () => {
    expect(extractListLoose({ rows: [1] }, 'rows')).toEqual([1]);
    expect(extractListLoose({ rows: 'text' }, 'rows')).toBe('text');
    expect(extractListLoose({ rows: [1] })).toBeUndefined();
  });

  it('rejects nullish payloads', () => {
    expect(extractListLoose(null, 'rows')).toBeUndefined();
    expect(extractListLoose(undefined)).toBeUndefined();
  });
});
