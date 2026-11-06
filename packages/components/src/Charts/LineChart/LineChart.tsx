import { computed, defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { useECharts } from '@free-code/plugins/echarts';
import { extractListLoose } from '../../Scene/shared/apiData';
import { fillSeriesFromRows, parseAxis, pickAxisFromRows, resolveApiOverlay } from '../utils';
import ChartApiOverlay from '../ChartApiOverlay';

export default defineComponent<ComponentType & { componentRef: any }>({
  props: { ...BaseComponent.props },
  setup(props) {
    const { containerRef: chartRef } = useECharts(() => {
      const configProps = props.config?.props || {};
      const legend: any = { show: true };
      if (configProps.legendPosition === 'none') legend.show = false;
      else legend[configProps.legendPosition || 'top'] = 0;

      // 绑定数据源后由 xField / series.field 接管数据；未绑定或未配置字段时沿用面板里的静态配置
      const hasApi = !!props.config?.api?.apiId;
      const apiList = hasApi ? extractListLoose(configProps.data, configProps.dataField || '') : undefined;
      const apiRows = Array.isArray(apiList) ? apiList : undefined;
      const rowsXAxis = hasApi ? pickAxisFromRows(apiRows, configProps.xField || '') : undefined;
      const series = Array.isArray(configProps.series)
        ? configProps.series.filter((item: any) => item && typeof item === 'object')
        : [];

      return {
        title: { text: configProps.title },
        tooltip: { trigger: 'axis', show: configProps.showTooltip !== false },
        legend,
        grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
        xAxis: { type: 'category', data: rowsXAxis ?? parseAxis(configProps.xAxis), boundaryGap: false },
        yAxis: { type: 'value' },
        series: (hasApi ? fillSeriesFromRows(series, apiRows) : series).map((item: any) => ({
          ...item,
          type: 'line',
          smooth: configProps.smooth,
          ...(configProps.areaFill ? { areaStyle: {} } : {}),
        })),
      };
    });
    const apiOverlay = computed(() => resolveApiOverlay(props.config));

    return () => {
      const { id, type, componentRef, config } = props;
      return (
        <div ref={componentRef} style={config?.style} data-id={id} data-type={type}>
          <div style={{ position: 'relative', height: '100%' }}>
            <div ref={chartRef} style={{ height: '100%' }} />
            <ChartApiOverlay state={apiOverlay.value} />
          </div>
        </div>
      );
    };
  },
});
