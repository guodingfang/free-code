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

describe('dataField 点号路径（嵌套分页对象）', () => {
  const paged = { page: { records: [{ id: 1 }, { id: 2 }], total: 77 }, titleMap: {} };

  it('strict 能取到 data.page.records', () => {
    expect(extractListStrict(paged, 'page.records')).toEqual([{ id: 1 }, { id: 2 }]);
  });

  it('loose 同样支持', () => {
    expect(extractListLoose(paged, 'page.records')).toHaveLength(2);
  });

  it('字段名本身带点时优先按整串当键（不被路径解析抢走）', () => {
    expect(extractListStrict({ 'a.b': [{ id: 9 }] }, 'a.b')).toEqual([{ id: 9 }]);
  });

  it('路径断掉返回 undefined', () => {
    expect(extractListStrict(paged, 'nope.records')).toBeUndefined();
    expect(extractListStrict({ page: null }, 'page.records')).toBeUndefined();
  });

  it('非数组目标 strict 返回 undefined、loose 原样返回', () => {
    expect(extractListStrict(paged, 'page')).toBeUndefined();
    expect(extractListLoose(paged, 'page')).toEqual(paged.page);
  });
});
