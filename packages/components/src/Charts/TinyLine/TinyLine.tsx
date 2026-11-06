import { computed, defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { useECharts } from '@free-code/plugins/echarts';
import { extractListLoose } from '../../Scene/shared/apiData';
import { mapTinyValues, parseData, resolveApiOverlay } from '../utils';
import ChartApiOverlay from '../ChartApiOverlay';

export default defineComponent<ComponentType & { componentRef: any }>({
  props: { ...BaseComponent.props },
  setup(props) {
    const { containerRef: chartRef } = useECharts(() => {
      const configProps = props.config?.props || {};
      // Canvas 不认 CSS 变量，颜色留空就让主题色板生效
      const color = configProps.color || undefined;
      // 绑定数据源后按 valueField 从数据行取值；未绑定或取不到时沿用面板里的静态数据
      const hasApi = !!props.config?.api?.apiId;
      const rows = hasApi ? extractListLoose(configProps.data, configProps.dataField || '') : undefined;
      const values = hasApi ? mapTinyValues(rows, configProps.valueField || '') || [] : parseData(configProps.data);
      const series: any = { type: 'line', smooth: configProps.smooth !== false, data: values };
      if (color) {
        series.lineStyle = { color };
        series.itemStyle = { color };
      }
      if (configProps.areaFill) series.areaStyle = { ...(color ? { color } : {}), opacity: 0.12 };
      return {
        grid: { top: 0, right: 0, bottom: 0, left: 0 },
        xAxis: { show: false, type: 'category' },
        yAxis: { show: false, type: 'value' },
        series: [series],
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
