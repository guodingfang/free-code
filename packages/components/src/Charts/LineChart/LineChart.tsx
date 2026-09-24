import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { useECharts } from '@free-code/plugins/echarts';
import { parseAxis } from '../utils';

export default defineComponent<ComponentType & { componentRef: any }>({
  props: { ...BaseComponent.props },
  setup(props) {
    const { containerRef: chartRef } = useECharts(() => {
      const configProps = props.config?.props || {};
      const legend: any = { show: true };
      if (configProps.legendPosition === 'none') legend.show = false;
      else legend[configProps.legendPosition || 'top'] = 0;

      return {
        title: { text: configProps.title },
        tooltip: { trigger: 'axis' },
        legend,
        grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
        xAxis: { type: 'category', data: parseAxis(configProps.xAxis), boundaryGap: false },
        yAxis: { type: 'value' },
        series: (configProps.series || []).map((series: any) => ({
          ...series, type: 'line', smooth: configProps.smooth,
          ...(configProps.areaFill ? { areaStyle: {} } : {}),
        })),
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
