import type { EChartsOption } from 'echarts';
import type { AdapterYAxisEnum } from './enums';

type ChartType = 'bar' | 'line' | 'candlestick';

interface GridOptions {
  left?: number | string;
  top?: number | string;
  right?: number | string;
  bottom?: number | string;
  height?: number | string;
  width?: number | string;
}

export interface ChartConfig {
  showZoom?: boolean;
  showTooltip?: boolean;
  showTitle?: boolean;
  showLegend?: boolean;
  tooltipFormatter?: (params: any[]) => string;
  xAxis?: Record<string, any>;
  yAxis?: Record<string, any>;
  showFormatterUnit?: boolean;
  axisPointer?: Record<string, any>;
}

export interface SeriesItem<T = ChartType> {
  type: T;
  name: string;
  data: (number | string)[];
  hidden?: boolean;
  yAxis?: 'left' | 'right';
  markPoint?: ('min' | 'max' | 'average')[];
  markLine?: ('min' | 'max' | 'average')[];
  [key: string]: any;
}

export interface OptionsItem<T = ChartType> {
  unit?: string[];
  formatterUnit?: string[];
  grid?: GridOptions;
  title?: Record<string, any> | string;
  legend?: Record<string, any>;
  series: SeriesItem<T>[];
  adapterYAxis?: AdapterYAxisEnum[];
}

export interface ChartOptions<T = ChartType> {
  xAxis: string[];
  data: OptionsItem<T>[];
  config?: ChartConfig;
}

export interface SimpleChartOptions<T = ChartType> {
  xAxis: string[];
  unit: string[];
  data: SeriesItem<T>[];
  config?: ChartConfig;
}

export interface MultipleEChartsOption extends EChartsOption {
  grid: any[];
  yAxis: any[];
  xAxis: any[];
  title: any[];
  legend: any[];
  axisPointer: any;
  series: any[];
}
