import { computed, defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { useECharts, useOptions } from '@free-code/plugins/echarts';
import type { ChartOptions } from '@free-code/plugins/echarts';
import { extractListLoose } from '../shared/apiData';
import {
  fillSeriesFromRows,
  parseAxis,
  resolveAnimationProps,
  resolveApiOverlay,
  resolveSeriesDelay,
  resolveItemVisible,
} from '../../Charts/utils';
import ChartApiOverlay from '../../Charts/ChartApiOverlay';
import { resolveChartRootStyle } from '../../Charts/chartStyle';

/** 只保留对象项：结构脚本产出的数组来自用户代码，null / 标量项不该让渲染链抛错 */
const safeArray = (value: unknown): any[] =>
  Array.isArray(value) ? value.filter((item: any) => item && typeof item === 'object') : [];

export default defineComponent<ComponentType & { componentRef: any }>({
  props: { ...BaseComponent.props },
  setup(props) {
    const { renderOptions } = useOptions();

    const buildOptions = () => {
      const configProps = props.config?.props || {};
      const hasApi = !!props.config?.api?.apiId;
      const apiData = hasApi ? configProps.data : undefined;
      const xField = (configProps.xField || '') as string;
      const dataField = (configProps.dataField || '') as string;

      let xAxis = parseAxis(configProps.xAxis);
      // 结构脚本理论上只会产出数组（非数组已在 resolveConfig 回落），这里再兜一层防止页面数据被手改
      let grids = safeArray(configProps.grids);
      const list = extractListLoose(apiData, dataField);

      // 接口返回里承载「数据项显隐」的字段：静态开关优先于它，两者合并判定见下
      const configField = (configProps.configField || '') as string;
      const configData =
        configField && apiData && typeof apiData === 'object' && !Array.isArray(apiData)
          ? (apiData[configField] as Record<string, any> | undefined)
          : undefined;

      if (hasApi) {
        // TablePro 式：配置了 field 的系列按 API 记录填数，无 field 保留静态
        grids = grids.map((grid: any) => ({ ...grid, series: fillSeriesFromRows(grid.series, list || []) }));
        // X 轴：绑定数据源且配置 xField → 取 API 记录字段；否则沿用配置 xAxis
        if (Array.isArray(list) && xField) {
          xAxis = list.map((row: any) => row?.[xField]).filter((value: any) => value !== undefined && value !== null);
        }
      }

      // 显隐必须**无条件**执行：没有接口时静态开关照样要生效（configData 为空即跟随静态）
      grids = grids.map((grid: any) => ({
        ...grid,
        series: safeArray(grid.series).filter((item: any) =>
          resolveItemVisible(item, configData ? configData[item.field] : undefined),
        ),
      }));

      const chartData = (grids || []).map((grid: any) => ({
        title: grid.title || undefined,
        unit: grid.unit?.filter(Boolean).length ? grid.unit : undefined,
        series: safeArray(grid.series).map((series: any, index: number) => ({
          type: series.type || 'bar',
          name: series.name,
          data: series.data || [],
          yAxis: series.yAxis || 'left',
          stack: series.stack || undefined,
          // 错峰入场：getSeriesItem 会把额外字段原样并进 ECharts 系列
          animationDelay: resolveSeriesDelay(configProps.stagger)(index),
          ...(configProps.showMark
            ? { markPoint: ['min', 'max'] as ('min' | 'max')[], markLine: ['average'] as 'average'[] }
            : {}),
          ...(series.color ? { itemStyle: { color: series.color }, lineStyle: { color: series.color } } : {}),
        })),
      }));

      return {
        ...renderOptions({
          xAxis,
          data: chartData,
          config: {
            showZoom: configProps.showZoom !== false,
            showTooltip: configProps.showTooltip !== false,
            showTitle: chartData.some((group: any) => group.title),
            showLegend: chartData.some((group: any) => group.series?.length > 1),
          },
        } as ChartOptions),
        // 与普通图表同口径：面板没显式配置时保持 ECharts 默认动效
        ...resolveAnimationProps(configProps),
      };
    };

    const { containerRef: chartRef } = useECharts(buildOptions);

    // 绑定 API 时的加载 / 错误态（未绑定数据源返回 null）
    const apiState = computed(() => resolveApiOverlay(props.config));

    return () => {
      const { id, type, componentRef, config } = props;

      return (
        <div ref={componentRef} style={resolveChartRootStyle(config?.style, '400px')} data-id={id} data-type={type}>
          <div style={{ position: 'relative', height: '100%' }}>
            <div ref={chartRef} style={{ height: '100%' }} />
            <ChartApiOverlay state={apiState.value} />
          </div>
        </div>
      );
    };
  },
});
