/**
 * ECharts 按需导入 + 自定义主题注册
 */
import * as echarts from 'echarts/core';
import { PieChart, LineChart, BarChart } from 'echarts/charts';
import {
  TitleComponent,
  TooltipComponent,
  LegendComponent,
  GridComponent,
  DataZoomComponent,
  MarkPointComponent,
  MarkLineComponent,
} from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import darkTheme from './themes/dark.json';
import lightTheme from './themes/light.json';

echarts.use([
  PieChart,
  LineChart,
  BarChart,
  TitleComponent,
  TooltipComponent,
  LegendComponent,
  GridComponent,
  DataZoomComponent,
  MarkPointComponent,
  MarkLineComponent,
  CanvasRenderer,
]);

// 注册自定义主题
echarts.registerTheme('light', lightTheme);
echarts.registerTheme('dark', darkTheme);

export default echarts;
