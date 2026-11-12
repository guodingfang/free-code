import { computed, defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { useECharts } from '@free-code/plugins/echarts';
import { extractListLoose } from '../../Scene/shared/apiData';
import {
  isDataEmpty,
  mapPieRows,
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
      // 绑定数据源后按 nameField / valueField 映射行数据；未绑定或数据未就绪时用静态数据 / 空数组
      const hasApi = !!props.config?.api?.apiId;
      const apiList = hasApi ? extractListLoose(configProps.data, configProps.dataField || '') : undefined;
      const apiRows = Array.isArray(apiList) ? apiList : undefined;
      const data = hasApi
        ? mapPieRows(apiRows, configProps.nameField || '', configProps.valueField || '') || []
        : parseData(configProps.data);
      return { configProps, data };
    });

    const { containerRef: chartRef } = useECharts(() => {
      const { configProps, data } = chartState.value;
      const legend: any = { show: true };
      if (configProps.legendPosition === 'none') legend.show = false;
      else legend[configProps.legendPosition || 'top'] = 0;

      return {
        ...resolveAnimationProps(configProps),
        title: { text: configProps.title, left: 'center' },
        tooltip: { trigger: 'item', show: configProps.showTooltip !== false },
        legend,
        series: [
          {
            type: 'pie',
            radius: configProps.innerRadius ? [`${configProps.innerRadius}%`, '70%'] : '60%',
            data,
            label: { show: configProps.showLabel !== false },
            // 扇区错峰：ECharts 允许 animationDelay 接收数据项下标
            animationDelay: resolveSeriesDelay(configProps.stagger),
          },
        ],
      };
    });
    const apiOverlay = computed(() => resolveApiOverlay(props.config));
    const empty = computed(() => {
      if (chartState.value.configProps.showEmpty !== true) return false;
      const state = apiOverlay.value;
      if (state?.loading || state?.error) return false;
      return isDataEmpty(chartState.value.data);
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
