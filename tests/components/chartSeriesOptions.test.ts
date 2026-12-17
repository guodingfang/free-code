import { describe, expect, it } from 'vitest';
import { useOptions } from '../../packages/plugins/src/echarts/useOptions';

/**
 * ChartPro 的系列透传：面板预设数组（markPoint/markLine）仍走 getMark；
 * 对象形态的 markLine / markPoint 与 lineStyle 等原始 ECharts 配置原样保留。
 */
describe('useOptions · 系列透传', () => {
  const render = (series: any) => {
    const { renderOptions } = useOptions();
    const options = renderOptions({
      xAxis: ['1', '2'],
      data: [{ title: 't', unit: [], series }],
      config: { showZoom: false, showTooltip: false, showTitle: false, showLegend: false },
    } as any);
    return (options as any).series;
  };

  it('数组 markLine 仍转换成预设标注线', () => {
    const [series] = render([{ name: 'A', type: 'line', data: [1, 2], markLine: ['average'] }]);
    expect(series.markLine).toBeTruthy();
    expect(Array.isArray(series.markLine.data)).toBe(true);
  });

  it('对象 markLine / markPoint 原样透传（自定义标注）', () => {
    const markLine = { data: [{ yAxis: 332 }] };
    const markPoint = { data: [{ coord: [0, 1], value: 1 }] };
    const [series] = render([{ name: 'A', type: 'line', data: [1, 2], markLine, markPoint }]);
    expect(series.markLine).toEqual(markLine);
    expect(series.markPoint).toEqual(markPoint);
  });

  it('lineStyle / itemStyle / barWidth 等额外字段透传', () => {
    const [series] = render([
      {
        name: 'A',
        type: 'bar',
        data: [1, 2],
        lineStyle: { type: 'dashed' },
        itemStyle: { opacity: 0.4 },
        barWidth: '30%',
      },
    ]);
    expect(series.lineStyle).toEqual({ type: 'dashed' });
    expect(series.itemStyle).toEqual({ opacity: 0.4 });
    expect(series.barWidth).toBe('30%');
  });

  it('yAxis 仍换成轴索引，不把 yAxis 字段带进 ECharts', () => {
    const [series] = render([{ name: 'A', type: 'line', data: [1], yAxis: 'right' }]);
    expect(series.yAxisIndex).toBe(1);
    expect(series.yAxis).toBeUndefined();
  });
});
