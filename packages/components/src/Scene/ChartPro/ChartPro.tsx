import { computed, defineComponent, watch } from 'vue';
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

export default defineComponent<ComponentType & { componentRef: any; onClick?: (...args: any[]) => any }>({
  props: { ...BaseComponent.props, onClick: Function },
  setup(props) {
    const { renderOptions } = useOptions();

    /** 系列额外样式：`options` 原样透传给 ECharts（markLine/markArea/itemStyle 等），与面板字段合并 */
    const seriesExtras = (series: any) => {
      const extra: Record<string, any> = {};
      const {
        type: _type,
        name: _name,
        data: _data,
        yAxis: _yAxis,
        stack: _stack,
        field: _field,
        visible: _visible,
        color: _color,
        lineType: _lineType,
        options: _options,
        ...rest
      } = series || {};
      // 结构脚本直接写在系列顶层的标记线 / 样式同样要进 ECharts（field 仅是取数字段，不能透传）
      Object.assign(extra, rest);
      if (series?.options && typeof series.options === 'object' && !Array.isArray(series.options)) {
        Object.assign(extra, series.options);
      }
      if (series?.lineType) extra.lineStyle = { ...(extra.lineStyle || {}), type: series.lineType };
      if (series?.color) {
        extra.itemStyle = { ...(extra.itemStyle || {}), color: series.color };
        extra.lineStyle = { ...(extra.lineStyle || {}), color: series.color };
      }
      return extra;
    };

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
        ...(grid.grid ? { grid: grid.grid } : {}),
        ...(grid.legend ? { legend: grid.legend } : {}),
        ...(grid.adapterYAxis ? { adapterYAxis: grid.adapterYAxis } : {}),
        ...(grid.formatterUnit ? { formatterUnit: grid.formatterUnit } : {}),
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
          ...seriesExtras(series),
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

    const { containerRef: chartRef, chartRef: chartInstance } = useECharts(buildOptions);

    const handleChartClick = (params: any) => {
      props.onClick?.({
        componentType: params?.componentType,
        seriesType: params?.seriesType,
        seriesIndex: params?.seriesIndex,
        seriesName: params?.seriesName,
        dataIndex: params?.dataIndex,
        name: params?.name,
        value: params?.value,
        data: params?.data,
      });
    };

    watch(
      chartInstance,
      (chart, previous) => {
        previous?.off?.('click', handleChartClick);
        chart?.on?.('click', handleChartClick);
      },
      { immediate: true },
    );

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
