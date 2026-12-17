import { describe, expect, it } from 'vitest';
import {
  applySeriesColor,
  buildChartSeries,
  fillSeriesFromRows,
  isDataEmpty,
  isSeriesDataEmpty,
  mapPieRows,
  mapRegionRows,
  mapTinyValues,
  pickAxisFromRows,
  resolveAnimationProps,
  resolveApiOverlay,
  resolveSeriesDelay,
  usesSecondaryAxis,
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

describe('mapRegionRows', () => {
  it('maps custom name / value fields for map regions', () => {
    expect(mapRegionRows([{ city: '西安市', total: '40' }], 'city', 'total')).toEqual([{ name: '西安市', value: 40 }]);
  });

  it('falls back to row.name / row.value and filters rows without a region name', () => {
    expect(mapRegionRows([{ name: '铜川市', value: 3 }, { name: '' }, {}, { name: '宝鸡市' }], '', '')).toEqual([
      { name: '铜川市', value: 3 },
      { name: '宝鸡市', value: 0 },
    ]);
  });

  it('returns undefined when data is not an array', () => {
    expect(mapRegionRows(undefined, 'city', 'total')).toBeUndefined();
    expect(mapRegionRows({ list: [] }, 'city', 'total')).toBeUndefined();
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

describe('resolveAnimationProps', () => {
  it('returns nothing when the panel is untouched, so ECharts defaults stay in place', () => {
    expect(resolveAnimationProps({})).toEqual({});
    expect(resolveAnimationProps(undefined)).toEqual({});
  });

  it('only emits the switch when animation is turned off', () => {
    expect(resolveAnimationProps({ animation: false })).toEqual({ animation: false });
    expect(resolveAnimationProps({ animation: true })).toEqual({});
  });

  it('honours the duration, including 0', () => {
    expect(resolveAnimationProps({ animationDuration: 1200 })).toEqual({
      animationDuration: 1200,
      animationEasing: 'cubicOut',
    });
    expect(resolveAnimationProps({ animationDuration: 0 }).animationDuration).toBe(0);
  });

  it('ignores blank durations instead of treating them as 0', () => {
    expect(resolveAnimationProps({ animationDuration: '' })).toEqual({});
    expect(resolveAnimationProps({ animationDuration: 'abc' })).toEqual({});
  });
});

describe('buildChartSeries (Line/Column/Bar)', () => {
  it('honours the per-series type and falls back to the chart default', () => {
    const series = buildChartSeries([{ name: 'A', type: 'bar' }, { name: 'B' }], {}, { defaultType: 'line' });
    expect(series.map((item) => item.type)).toEqual(['bar', 'line']);
  });

  it('maps 右轴 to the second value axis of the chart dimension', () => {
    const vertical = buildChartSeries([{ name: 'A', yAxis: 'right' }, { name: 'B' }], {}, { defaultType: 'bar' });
    expect(vertical.map((item) => item.yAxisIndex)).toEqual([1, 0]);
    const horizontal = buildChartSeries([{ name: 'A', yAxis: 'right' }], {}, { defaultType: 'bar', valueAxis: 'x' });
    expect(horizontal[0].xAxisIndex).toBe(1);
    // 面板字段不该漏进 ECharts 系列
    expect(vertical[0].yAxis).toBeUndefined();
  });

  it('stacks by the series group name, falling back to the chart-level switch', () => {
    const series = buildChartSeries(
      [{ name: 'A', stack: '销量' }, { name: 'B', stack: '' }, { name: 'C' }],
      { stack: true },
      { defaultType: 'bar' },
    );
    expect(series.map((item) => item.stack)).toEqual(['销量', 'total', 'total']);
    expect(buildChartSeries([{ name: 'C' }], {}, { defaultType: 'bar' })[0].stack).toBeUndefined();
  });

  it('applies line extras only to line series and keeps stagger delays', () => {
    const series = buildChartSeries(
      [
        { name: 'A', type: 'line' },
        { name: 'B', type: 'bar' },
      ],
      { stagger: true },
      {
        defaultType: 'bar',
        lineExtra: () => ({ smooth: true }),
      },
    );
    expect(series[0]).toMatchObject({ smooth: true, animationDelay: 0 });
    expect(series[1].smooth).toBeUndefined();
    expect(series[1].animationDelay).toBe(60);
  });
});

describe('usesSecondaryAxis', () => {
  it('only reports true when a series actually uses the second value axis', () => {
    expect(usesSecondaryAxis([{ yAxisIndex: 0 }, { yAxisIndex: 1 }])).toBe(true);
    expect(usesSecondaryAxis([{ yAxisIndex: 0 }])).toBe(false);
    expect(usesSecondaryAxis([{ xAxisIndex: 1 }])).toBe(false);
    expect(usesSecondaryAxis([{ xAxisIndex: 1 }], 'x')).toBe(true);
    expect(usesSecondaryAxis([])).toBe(false);
  });
});

describe('applySeriesColor', () => {
  it('moves series color onto itemStyle and lineStyle', () => {
    expect(applySeriesColor({ name: 'A', color: '#f00', data: [1] })).toEqual({
      name: 'A',
      data: [1],
      itemStyle: { color: '#f00' },
      lineStyle: { color: '#f00' },
    });
  });

  it('strips field and keeps existing style objects', () => {
    expect(applySeriesColor({ field: 'sales', color: '#0f0', itemStyle: { opacity: 0.5 } })).toEqual({
      itemStyle: { opacity: 0.5, color: '#0f0' },
      lineStyle: { color: '#0f0' },
    });
  });

  it('leaves uncolored series as a field-free copy', () => {
    const source = { name: 'B', data: [1], field: 'b' };
    const result = applySeriesColor(source);
    expect(result).toEqual({ name: 'B', data: [1] });
    expect(source).toEqual({ name: 'B', data: [1], field: 'b' });
  });
});

describe('resolveSeriesDelay', () => {
  it('stagger grows by 60ms per index when explicitly enabled', () => {
    const delay = resolveSeriesDelay(true);
    expect([delay(0), delay(1), delay(3)]).toEqual([0, 60, 180]);
  });

  it('is a no-op when stagger is off or unset', () => {
    expect(resolveSeriesDelay(false)(5)).toBe(0);
    expect(resolveSeriesDelay(undefined)(2)).toBe(0);
  });
});

describe('empty-state helpers', () => {
  it('treats non-arrays and empty arrays as empty', () => {
    expect(isDataEmpty(undefined)).toBe(true);
    expect(isDataEmpty([])).toBe(true);
    expect(isDataEmpty([0])).toBe(false);
  });

  it('only reports empty series when every series has no data', () => {
    expect(isSeriesDataEmpty([])).toBe(true);
    expect(isSeriesDataEmpty([{ data: [] }, { data: [] }])).toBe(true);
    expect(isSeriesDataEmpty([{ data: [] }, { data: [0] }])).toBe(false);
    expect(isSeriesDataEmpty([{ data: [0, 0] }])).toBe(false);
  });
});
