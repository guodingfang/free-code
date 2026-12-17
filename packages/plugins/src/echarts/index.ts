import echarts from './setup';

export { useECharts } from './useECharts';
export { useOptions } from './useOptions';

/** 地图 GeoJSON 必须先注册再进 option，注册名由调用方保证唯一。 */
export function registerMap(mapName: string, geoJson: unknown): void {
  echarts.registerMap(mapName, geoJson as any);
}

export type {
  ChartOptions,
  ChartConfig,
  OptionsItem,
  SeriesItem,
  SimpleChartOptions,
  MultipleEChartsOption,
} from './types';
