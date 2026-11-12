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
      // 绑定数据源后由 xField / series.field 接管数据；未绑定或未配置字段时沿用面板里的静态配置
      const hasApi = !!props.config?.api?.apiId;
      const apiList = hasApi ? extractListLoose(configProps.data, configProps.dataField || '') : undefined;
      const apiRows = Array.isArray(apiList) ? apiList : undefined;
      const rowsXAxis = hasApi ? pickAxisFromRows(apiRows, configProps.xField || '') : undefined;
      const rawSeries = Array.isArray(configProps.series)
        ? configProps.series.filter((item: any) => item && typeof item === 'object')
        : [];
      const series = buildChartSeries(hasApi ? fillSeriesFromRows(rawSeries, apiRows) : rawSeries, configProps, {
        defaultType: 'line',
        lineExtra: () => ({
          smooth: configProps.smooth,
          ...(configProps.areaFill ? { areaStyle: {} } : {}),
        }),
      });
      return { configProps, series, xAxisData: rowsXAxis ?? parseAxis(configProps.xAxis) };
    });

    const { containerRef: chartRef } = useECharts(() => {
      const { configProps, series, xAxisData } = chartState.value;
      const legend: any = { show: true };
      if (configProps.legendPosition === 'none') legend.show = false;
      else legend[configProps.legendPosition || 'top'] = 0;

      return {
        ...resolveAnimationProps(configProps),
        title: { text: configProps.title },
        tooltip: { trigger: 'axis', show: configProps.showTooltip !== false },
        legend,
        grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
        xAxis: { type: 'category', data: xAxisData, boundaryGap: false },
        // 只有真的配了右轴系列才加第二条数值轴，否则会多出一条无意义的右侧刻度
        yAxis: usesSecondaryAxis(series)
          ? [{ type: 'value' }, { type: 'value', position: 'right', splitLine: { show: false } }]
          : { type: 'value' },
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
