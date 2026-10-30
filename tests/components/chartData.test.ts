import { describe, expect, it } from 'vitest';
import { fillSeriesFromRows, mapPieRows, pickAxisFromRows } from '../../packages/components/src/Charts/utils';

describe('fillSeriesFromRows (Line/Column/Bar)', () => {
  it('maps rows for series with a field and keeps static series untouched', () => {
    const series = [
      { name: '销量', field: 'sales', data: [1, 2] },
      { name: '利润', data: [3, 4] },
    ];
    const rows = [{ sales: '120' }, { sales: 200 }];
    expect(fillSeriesFromRows(series, rows)).toEqual([
      { name: '销量', field: 'sales', data: [120, 200] },
      { name: '利润', data: [3, 4] },
    ]);
  });

  it('turns missing / non-numeric cells into 0 instead of NaN', () => {
    expect(fillSeriesFromRows([{ field: 'sales' }], [{}, { sales: 'abc' }])).toEqual([
      { field: 'sales', data: [0, 0] },
    ]);
  });

  it('empties mapped series when data is not ready, but keeps static ones', () => {
    const series = [{ field: 'sales' }, { data: [1] }];
    expect(fillSeriesFromRows(series, undefined)).toEqual([{ field: 'sales', data: [] }, { data: [1] }]);
  });

  it('drops non-object series coming from user scripts', () => {
    expect(fillSeriesFromRows([null, 1, { name: 'x' }], [{ a: 1 }])).toEqual([{ name: 'x' }]);
  });
});

describe('pickAxisFromRows', () => {
  it('reads the configured row field and skips nullish cells', () => {
    expect(pickAxisFromRows([{ month: '1月' }, { month: null }, { month: 2 }], 'month')).toEqual(['1月', 2]);
  });

  it('returns undefined without rows or without a field', () => {
    expect(pickAxisFromRows(undefined, 'month')).toBeUndefined();
    expect(pickAxisFromRows([{ month: '1月' }], '')).toBeUndefined();
  });

  it('returns the filtered (possibly empty) list when rows exist', () => {
    expect(pickAxisFromRows([{ other: 1 }], 'month')).toEqual([]);
  });
});

describe('mapPieRows', () => {
  it('maps custom name / value fields', () => {
    expect(mapPieRows([{ label: 'A', total: '40' }], 'label', 'total')).toEqual([{ name: 'A', value: 40 }]);
  });

  it('falls back to row.name / row.value when fields are empty', () => {
    expect(mapPieRows([{ name: 'B', value: 3 }], '', '')).toEqual([{ name: 'B', value: 3 }]);
  });

  it('returns undefined when data is not an array', () => {
    expect(mapPieRows(undefined, 'label', 'total')).toBeUndefined();
    expect(mapPieRows({ list: [] }, 'label', 'total')).toBeUndefined();
  });
});
