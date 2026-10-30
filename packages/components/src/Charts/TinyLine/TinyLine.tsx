import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { useECharts } from '@free-code/plugins/echarts';
import { parseData } from '../utils';

export default defineComponent<ComponentType & { componentRef: any }>({
  props: { ...BaseComponent.props },
  setup(props) {
    const { containerRef: chartRef } = useECharts(() => {
      const configProps = props.config?.props || {};
      // Canvas 不认 CSS 变量，颜色留空就让主题色板生效
      const color = configProps.color || undefined;
      const series: any = { type: 'line', smooth: configProps.smooth !== false, data: parseData(configProps.data) };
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
    return () => {
      const { id, type, componentRef, config } = props;
      return (
        <div ref={componentRef} style={config?.style} data-id={id} data-type={type}>
          <div ref={chartRef} style={{ height: '100%' }} />
        </div>
      );
    };
  },
});
