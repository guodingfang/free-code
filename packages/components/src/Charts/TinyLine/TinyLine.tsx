import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { useECharts } from '@free-code/plugins/echarts';
import { parseData } from '../utils';

export default defineComponent<ComponentType & { componentRef: any }>({
  props: { ...BaseComponent.props },
  setup(props) {
    const { containerRef: chartRef } = useECharts(() => {
      const p = props.config?.props || {};
      const color = p.color || '#409eff';
      return {
        grid: { top: 0, right: 0, bottom: 0, left: 0 },
        xAxis: { show: false, type: 'category' },
        yAxis: { show: false, type: 'value' },
        series: [{
          type: 'line', smooth: p.smooth !== false,
          data: parseData(p.data),
          lineStyle: { color },
          itemStyle: { color },
          ...(p.areaFill ? { areaStyle: { color: `${color}20` } } : {}),
        }],
      };
    });
    return () => {
      const { id, type, componentRef, config } = props;
      return (
        <div ref={componentRef} style={config?.style} data-id={id} data-type={type}>
          <div ref={chartRef} style={{ height: config.props?.height || '100px' }} />
        </div>
      );
    };
  },
});
