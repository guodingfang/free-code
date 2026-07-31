import type { EChartsOption } from 'echarts';
import type {
  GridOption,
  XAXisOption,
  YAXisOption,
  AxisPointerOption,
  SeriesOption,
} from 'echarts/types/dist/shared';

export interface MultipleEChartsOption extends EChartsOption {
  grid: GridOption[];
  yAxis: YAXisOption[];
  xAxis: XAXisOption[];
  title: TitleOption[];
  legend: LegendOption[];
  axisPointer: AxisPointerOption;
  series: any[];
}
