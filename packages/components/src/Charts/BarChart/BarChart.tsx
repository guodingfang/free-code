import { computed, defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { useECharts } from '@free-code/plugins/echarts';
import { extractListLoose } from '../../Scene/shared/apiData';
import {
  buildChartSeries,
  fillSeriesFromRows,
  isSeriesDataEmpty,
  parseAxis,
  pickAxisFromRows,
  resolveAnimationProps,
  resolveApiOverlay,
  usesSecondaryAxis,
} from '../utils';
import ChartApiOverlay from '../ChartApiOverlay';
import { resolveChartRootStyle } from '../chartStyle';

export default defineComponent<ComponentType & { componentRef: any }>({
  props: { ...BaseComponent.props },
  setup(props) {
    const chartState = computed(() => {
      const configProps = props.config?.props || {};
      // 绑定数据源后由 yField / series.field 接管数据；未绑定或未配置字段时沿用面板里的静态配置
      const hasApi = !!props.config?.api?.apiId;
      const apiList = hasApi ? extractListLoose(configProps.data, configProps.dataField || '') : undefined;
      const apiRows = Array.isArray(apiList) ? apiList : undefined;
      const rowsYAxis = hasApi ? pickAxisFromRows(apiRows, configProps.yField || '') : undefined;
      const rawSeries = Array.isArray(configProps.series)
        ? configProps.series.filter((item: any) => item && typeof item === 'object')
        : [];
      const series = buildChartSeries(hasApi ? fillSeriesFromRows(rawSeries, apiRows) : rawSeries, configProps, {
        defaultType: 'bar',
        // 条形图横过来放：数值在 x 轴，“右轴”即第二条数值轴
        valueAxis: 'x',
      });
      return { configProps, series, yAxisData: rowsYAxis ?? parseAxis(configProps.yAxis) };
    });

    const { containerRef: chartRef } = useECharts(() => {
      const { configProps, series, yAxisData } = chartState.value;
      const legend: any = { show: true };
      if (configProps.legendPosition === 'none') legend.show = false;
      else legend[configProps.legendPosition || 'top'] = 0;

      return {
        ...resolveAnimationProps(configProps),
        title: { text: configProps.title },
        tooltip: { trigger: 'axis', show: configProps.showTooltip !== false },
        legend,
        grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
        // 条形图的数值轴是 x：右轴系列 → 顶部第二条数值轴，没有右轴系列就保持单轴
        xAxis: usesSecondaryAxis(series, 'x')
          ? [{ type: 'value' }, { type: 'value', position: 'top', splitLine: { show: false } }]
          : { type: 'value' },
        yAxis: { type: 'category', data: yAxisData },
        series,
      };
    });
    const apiOverlay = computed(() => resolveApiOverlay(props.config));
    const empty = computed(() => {
      if (chartState.value.configProps.showEmpty !== true) return false;
      const state = apiOverlay.value;
      if (state?.loading || state?.error) return false;
      return isSeriesDataEmpty(chartState.value.series);
    });

    return () => {
      const { id, type, componentRef, config } = props;
      return (
        <div ref={componentRef} style={resolveChartRootStyle(config?.style, '300px')} data-id={id} data-type={type}>
          <div style={{ position: 'relative', height: '100%' }}>
            <div ref={chartRef} style={{ height: '100%' }} />
            <ChartApiOverlay state={apiOverlay.value} empty={empty.value} />
          </div>
        </div>
      );
    };
  },
});
