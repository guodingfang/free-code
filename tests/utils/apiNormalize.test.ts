import { describe, expect, it } from 'vitest';
import {
  asArray,
  normalizeApiDefinitions,
  toEnabledStatus,
  toEnabledStatusCode,
  toNumber,
  toStringArray,
  toStringId,
  toStringIds,
  withTotal,
} from '../../packages/utils/src/apiNormalize';

describe('status normalization', () => {
  it('maps backend 0 / "0" / false / "disabled" to disabled and everything else to enabled', () => {
    for (const raw of [0, '0', false, 'disabled']) expect(toEnabledStatus(raw)).toBe('disabled');
    for (const raw of [1, '1', true, undefined, null]) expect(toEnabledStatus(raw)).toBe('enabled');
  });

  it('maps the frontend literal back to a numeric code', () => {
    expect(toEnabledStatusCode('disabled')).toBe(0);
    expect(toEnabledStatusCode('enabled')).toBe(1);
  });
});

describe('id normalization', () => {
  it('stringifies ids and never emits "undefined"', () => {
    expect(toStringId(123)).toBe('123');
    expect(toStringId(null)).toBe('');
    expect(toStringId(undefined)).toBe('');
  });

  it('keeps write-side ids as strings so snowflake ids are not rounded', () => {
    const snowflake = '1789456123456789012';
    expect(toStringIds([snowflake, 3, null, '', '  '])).toEqual([snowflake, '3']);
    expect(toStringIds('not-an-array')).toEqual([]);
  });
});

describe('scalar / array normalization', () => {
  it('converts numeric-looking values with a finite fallback', () => {
    expect(toNumber('12')).toBe(12);
    expect(toNumber('x', 5)).toBe(5);
    expect(toNumber(undefined)).toBe(0);
  });

  it('only accepts arrays and stringifies their items', () => {
    expect(toStringArray([1, '2'])).toEqual(['1', '2']);
    expect(toStringArray(null)).toEqual([]);
  });
});

describe('withTotal', () => {
  it('normalizes the wire page into a ListResult', () => {
    expect(withTotal({ list: [1], total: '12' })).toEqual({ list: [1], total: 12 });
  });

  it('defaults a missing list to an empty array and a missing total to 0', () => {
    expect(withTotal(null)).toEqual({ list: [], total: 0 });
    expect(withTotal({ total: 3 } as any)).toEqual({ list: [], total: 3 });
  });
});

describe('asArray', () => {
  it('returns arrays as-is so callers keep reference identity', () => {
    const list = [1, 2];
    expect(asArray(list)).toBe(list);
  });

  it('collects object values, covering the legacy `{}` collection shape', () => {
    expect(asArray({ a: 1, b: 2 })).toEqual([1, 2]);
    expect(asArray({})).toEqual([]);
  });

  it('returns an empty array for null / scalars', () => {
    for (const raw of [null, undefined, 'text', 3, true]) expect(asArray(raw)).toEqual([]);
  });
});

describe('normalizeApiDefinitions', () => {
  it('rewrites the legacy dataSource sourceType to api', () => {
    const apis = normalizeApiDefinitions({ list: { id: 'list', sourceType: 'dataSource' } });
    expect(apis.list.sourceType).toBe('api');
  });

  it('falls back to the record key when the definition has no id', () => {
    expect(normalizeApiDefinitions({ orphan: { name: '孤儿' } }).orphan).toMatchObject({ id: 'orphan', name: '孤儿' });
  });

  it('drops non-object entries and non-object input', () => {
    expect(normalizeApiDefinitions({ a: null, b: 'x', c: [1], d: { id: 'd' } })).toEqual({ d: { id: 'd' } });
    expect(normalizeApiDefinitions([1, 2])).toEqual({});
    expect(normalizeApiDefinitions(null)).toEqual({});
  });

  it('does not mutate the incoming definitions', () => {
    const source = { list: { id: 'list', sourceType: 'dataSource' } };
    normalizeApiDefinitions(source);
    expect(source.list.sourceType).toBe('dataSource');
  });
});
