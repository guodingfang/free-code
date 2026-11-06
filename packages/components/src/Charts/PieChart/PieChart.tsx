import { computed, defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { useECharts } from '@free-code/plugins/echarts';
import { extractListLoose } from '../../Scene/shared/apiData';
import { mapPieRows, parseData, resolveApiOverlay } from '../utils';
import ChartApiOverlay from '../ChartApiOverlay';

export default defineComponent<ComponentType & { componentRef: any }>({
  props: { ...BaseComponent.props },
  setup(props) {
    const { containerRef: chartRef } = useECharts(() => {
      const configProps = props.config?.props || {};
      const legend: any = { show: true };
      if (configProps.legendPosition === 'none') legend.show = false;
      else legend[configProps.legendPosition || 'top'] = 0;

      // 绑定数据源后按 nameField / valueField 映射行数据；未绑定或数据未就绪时用静态数据 / 空数组
      const hasApi = !!props.config?.api?.apiId;
      const apiList = hasApi ? extractListLoose(configProps.data, configProps.dataField || '') : undefined;
      const apiRows = Array.isArray(apiList) ? apiList : undefined;
      const data = hasApi
        ? mapPieRows(apiRows, configProps.nameField || '', configProps.valueField || '') || []
        : parseData(configProps.data);

      return {
        title: { text: configProps.title, left: 'center' },
        tooltip: { trigger: 'item', show: configProps.showTooltip !== false },
        legend,
        series: [
          {
            type: 'pie',
            radius: configProps.innerRadius ? [`${configProps.innerRadius}%`, '70%'] : '60%',
            data,
            label: { show: configProps.showLabel !== false },
          },
        ],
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
