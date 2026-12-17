import type { ChartOptions, OptionsItem, SeriesItem, MultipleEChartsOption } from './types';
import { GridEnum, AdapterYAxisEnum } from './enums';
import { roundByMagnitude } from './utils';
import { formatter as defaultFormatter } from './utils';
import { resolveTooltipAppendTarget } from './tooltip';
import type { YAXisOption } from 'echarts/types/dist/shared';

const omit = (source: Record<string, any>, keys: string[]) => {
  const result: Record<string, any> = {};
  for (const key of Object.keys(source)) {
    if (!keys.includes(key)) result[key] = source[key];
  }
  return result;
};

export function useOptions() {
  const defaultGridTop = 12;
  const defaultTitleTop = 3;
  const defaultLegendTop = 6;

  const getPosition = (item: OptionsItem, index: number, total: number) => {
    const topRatio = index / total;
    const heightRatio = 1 / total;

    const defaultGrid = {
      left: GridEnum.Left,
      right: GridEnum.Right,
      top: total === 1 ? (item.title ? '20%' : '17%') : `${topRatio * 90 + defaultGridTop}%`,
      height: total === 1 ? '66%' : `${heightRatio * 56}%`,
    };

    const defaultTitle = {
      text: item.title,
      top: `${topRatio * 90 + defaultTitleTop}%`,
      left: 10,
    };

    const defaultLegend = {
      data: item.series.map((seriesItem) => seriesItem.name),
      top: total === 1 ? (item.title ? '11%' : '6%') : `${topRatio * 90 + defaultLegendTop}%`,
      left: 'center',
    };

    const gird = item.grid || defaultGrid;
    const title = item.title ? (typeof item.title === 'object' ? item.title : defaultTitle) : {};
    const legend = item.legend || defaultLegend;
    return {
      gird,
      title,
      legend: {
        ...legend,
        selected: item.series.reduce(
          (accumulator, current) => {
            accumulator[current.name] = !current.hidden;
            return accumulator;
          },
          {} as Record<string, boolean>,
        ),
      },
    };
  };

  const getMark = ({
    markPoint,
    markLine,
  }: {
    markPoint?: ('min' | 'max' | 'average')[];
    markLine?: ('min' | 'max' | 'average')[];
  }) => {
    const keys: Record<string, string> = { min: '最小值', max: '最大值', average: '平均值' };
    return {
      markPoint: {
        symbol: 'rect',
        symbolSize: '30',
        data: markPoint?.map((item) => ({
          type: item,
          name: keys[item],
          symbolSize: 1,
          label: { color: '#fff', backgroundColor: 'inherit', padding: [0, 7], height: 22 },
          symbolOffset: item === 'max' ? [0, -15] : [0, 15],
        })),
      },
      markLine: {
        symbol: ['none', 'none'],
        animation: false,
        data: markLine?.map((item) => ({ type: item, name: keys[item] })),
      },
    };
  };

  const getSeriesItem = (items: SeriesItem[], index: number) => {
    return items.map((item: any) => {
      // 数组写法是面板预设（min/max/average），对象写法是原样透传的 ECharts 配置（自定义 markLine/markArea）
      const presetPoint = Array.isArray(item.markPoint) ? item.markPoint : undefined;
      const presetLine = Array.isArray(item.markLine) ? item.markLine : undefined;
      const customPoint = item.markPoint !== undefined && !Array.isArray(item.markPoint) ? item.markPoint : undefined;
      const customLine = item.markLine !== undefined && !Array.isArray(item.markLine) ? item.markLine : undefined;
      return {
        name: item.name,
        type: item.type,
        xAxisIndex: index,
        yAxisIndex: item.yAxis === 'right' ? index * 2 + 1 : index * 2,
        data: item.data,
        ...(presetPoint || presetLine ? getMark({ markPoint: presetPoint, markLine: presetLine }) : {}),
        ...omit(item, ['name', 'type', 'data', 'yAxis', 'markPoint', 'markLine']),
        ...(customPoint !== undefined ? { markPoint: customPoint } : {}),
        ...(customLine !== undefined ? { markLine: customLine } : {}),
      };
    });
  };

  const renderOptions = (chartOptions: ChartOptions): MultipleEChartsOption => {
    const { config, data } = chartOptions;
    const {
      showZoom = true,
      showTooltip = true,
      showTitle = true,
      showLegend = true,
      tooltipFormatter = defaultFormatter,
      showFormatterUnit = false,
      axisPointer = { type: 'shadow' },
    } = config || {};

    const options: MultipleEChartsOption = {
      grid: [],
      xAxis: [],
      yAxis: [],
      title: [],
      legend: [],
      tooltip: {
        // 不全屏时仍挂 body（避免被卡片 overflow 裁剪）；全屏时挂进全屏元素，否则浏览器不渲染
        appendTo: (dom: HTMLElement) => resolveTooltipAppendTarget(dom),
        show: showTooltip,
        trigger: 'axis',
        axisPointer,
        confine: false,
        formatter: ((params: Record<string, any>[]) => {
          if (showFormatterUnit) {
            params.forEach((item: Record<string, any>) => {
              const currentGrid = data?.[item.axisIndex];
              const yAxis =
                currentGrid.series.find((seriesItem) => seriesItem.name === item.seriesName)?.yAxis || 'left';
              item.unit = yAxis === 'right' ? currentGrid?.formatterUnit?.[1] : currentGrid?.formatterUnit?.[0];
            });
          }
          return tooltipFormatter(params);
        }) as any,
      },
      axisPointer: { link: [{ xAxisIndex: 'all' }] },
      dataZoom: showZoom
        ? [
            { type: 'inside', xAxisIndex: chartOptions.data.map((_, index) => index) },
            { type: 'slider', xAxisIndex: chartOptions.data.map((_, index) => index) },
          ]
        : [{ show: false }, { show: false }],
      series: [],
    };

    const total = chartOptions.data.length;
    chartOptions.data.forEach((item, index) => {
      const { adapterYAxis = null } = item;
      const { gird, title, legend } = getPosition(item, index, total);

      options.grid.push(gird);
      showTitle && options.title.push(title);
      showLegend && options.legend.push(legend);

      options.xAxis.push({
        data: chartOptions.xAxis || [],
        gridIndex: index,
        axisLabel: { show: index === chartOptions.data.length - 1 },
        ...config?.xAxis,
      });

      const leftYAxis: YAXisOption = {
        type: 'value',
        gridIndex: index,
        name: item?.unit?.[0],
        nameGap: 17,
        axisLabel: { formatter: (value: number) => value.toFixed(2) },
        ...config?.yAxis,
      };

      const rightYAxis: YAXisOption = {
        type: 'value',
        gridIndex: index,
        name: item?.unit?.[1],
        nameGap: 17,
        axisLabel: { formatter: (value: number) => value.toFixed(2) },
        ...config?.yAxis,
      };

      if (adapterYAxis) {
        if (adapterYAxis.some((adapter) => [AdapterYAxisEnum.Left, AdapterYAxisEnum.LeftMax].includes(adapter))) {
          leftYAxis.max = ({ max }) => roundByMagnitude(max, 'max');
        }
        if (adapterYAxis.some((adapter) => [AdapterYAxisEnum.Left, AdapterYAxisEnum.LeftMin].includes(adapter))) {
          leftYAxis.min = ({ min }) => roundByMagnitude(min, 'min');
        }
        if (adapterYAxis.some((adapter) => [AdapterYAxisEnum.Right, AdapterYAxisEnum.RightMax].includes(adapter))) {
          rightYAxis.max = ({ max }) => roundByMagnitude(max, 'max');
        }
        if (adapterYAxis.some((adapter) => [AdapterYAxisEnum.Right, AdapterYAxisEnum.RightMin].includes(adapter))) {
          rightYAxis.min = ({ min }) => roundByMagnitude(min, 'min');
        }
      }

      options.yAxis.push(leftYAxis, rightYAxis);
      options.series.push(...getSeriesItem(item.series, index));
    });

    return options;
  };

  return { renderOptions };
}
