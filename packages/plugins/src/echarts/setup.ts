import * as echarts from 'echarts/core';
import { PieChart, LineChart, BarChart, FunnelChart, MapChart, ScatterChart } from 'echarts/charts';
import {
  TitleComponent,
  TooltipComponent,
  LegendComponent,
  GridComponent,
  DataZoomComponent,
  MarkPointComponent,
  MarkLineComponent,
  GeoComponent,
  VisualMapComponent,
} from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import darkTheme from './themes/dark.json';
import lightTheme from './themes/light.json';

echarts.use([
  PieChart,
  LineChart,
  BarChart,
  FunnelChart,
  MapChart,
  ScatterChart,
  TitleComponent,
  TooltipComponent,
  LegendComponent,
  GridComponent,
  DataZoomComponent,
  MarkPointComponent,
  MarkLineComponent,
  GeoComponent,
  VisualMapComponent,
  CanvasRenderer,
]);

echarts.registerTheme('light', lightTheme);
echarts.registerTheme('dark', darkTheme);

export default echarts;
