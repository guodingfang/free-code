import { computed, defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { useECharts } from '@free-code/plugins/echarts';
import { extractListLoose } from '../../Scene/shared/apiData';
import {
  isDataEmpty,
  mapTinyValues,
  parseData,
  resolveAnimationProps,
  resolveApiOverlay,
  resolveSeriesDelay,
} from '../utils';
import ChartApiOverlay from '../ChartApiOverlay';
import { resolveChartRootStyle } from '../chartStyle';

export default defineComponent<ComponentType & { componentRef: any }>({
  props: { ...BaseComponent.props },
  setup(props) {
    const chartState = computed(() => {
      const configProps = props.config?.props || {};
      // 绑定数据源后按 valueField 从数据行取值；未绑定或取不到时沿用面板里的静态数据
      const hasApi = !!props.config?.api?.apiId;
      const rows = hasApi ? extractListLoose(configProps.data, configProps.dataField || '') : undefined;
      const values = hasApi ? mapTinyValues(rows, configProps.valueField || '') || [] : parseData(configProps.data);
      return { configProps, values };
    });

    const { containerRef: chartRef } = useECharts(() => {
      const { configProps, values } = chartState.value;
      // Canvas 不认 CSS 变量，颜色留空就让主题色板生效
      const color = configProps.color || undefined;
      const series: any = {
        type: 'line',
        smooth: configProps.smooth !== false,
        data: values,
        animationDelay: resolveSeriesDelay(configProps.stagger),
      };
      if (color) {
        series.lineStyle = { color };
        series.itemStyle = { color };
      }
      if (configProps.areaFill) series.areaStyle = { ...(color ? { color } : {}), opacity: 0.12 };
      return {
        ...resolveAnimationProps(configProps),
        grid: { top: 0, right: 0, bottom: 0, left: 0 },
        xAxis: { show: false, type: 'category' },
        yAxis: { show: false, type: 'value' },
        series: [series],
      };
    });

    const apiOverlay = computed(() => resolveApiOverlay(props.config));
    const empty = computed(() => {
      if (chartState.value.configProps.showEmpty !== true) return false;
      const state = apiOverlay.value;
      if (state?.loading || state?.error) return false;
      return isDataEmpty(chartState.value.values);
    });

    return () => {
      const { id, type, componentRef, config } = props;
      return (
        <div ref={componentRef} style={resolveChartRootStyle(config?.style, '100px')} data-id={id} data-type={type}>
          <div style={{ position: 'relative', height: '100%' }}>
            <div ref={chartRef} style={{ height: '100%' }} />
            <ChartApiOverlay state={apiOverlay.value} empty={empty.value} />
          </div>
        </div>
      );
    };
  },
});
