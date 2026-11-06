import { describe, expect, it } from 'vitest';
import {
  fillSeriesFromRows,
  mapPieRows,
  mapTinyValues,
  pickAxisFromRows,
  resolveApiOverlay,
} from '../../packages/components/src/Charts/utils';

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

describe('mapTinyValues', () => {
  it('reads the configured row field and coerces non-numbers to 0', () => {
    expect(mapTinyValues([{ total: '12' }, { total: 8 }, { total: 'abc' }, {}], 'total')).toEqual([12, 8, 0, 0]);
  });

  it('uses numeric rows directly when the payload is already a number array', () => {
    expect(mapTinyValues([1, '2', null], 'total')).toEqual([1, 2, 0]);
  });

  it('falls back to row.value when valueField is empty', () => {
    expect(mapTinyValues([{ value: 5 }, { value: '6' }], '')).toEqual([5, 6]);
  });

  it('returns undefined when data is not an array', () => {
    expect(mapTinyValues(undefined, 'total')).toBeUndefined();
    expect(mapTinyValues({ list: [1] }, 'total')).toBeUndefined();
  });
});

describe('resolveApiOverlay', () => {
  it('returns null until a data source is bound', () => {
    expect(resolveApiOverlay(undefined)).toBeNull();
    expect(resolveApiOverlay({ props: { loading: true } })).toBeNull();
  });

  it('mirrors the injected loading / error props once bound', () => {
    expect(resolveApiOverlay({ api: { apiId: 'a1' }, props: { loading: true } })).toEqual({
      loading: true,
      error: null,
    });
    const error = { message: 'boom' };
    expect(resolveApiOverlay({ api: { apiId: 'a1' }, props: { loading: false, error } })).toEqual({
      loading: false,
      error,
    });
  });
});
