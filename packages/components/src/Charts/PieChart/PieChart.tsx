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
      const legend: any = { show: true };
      if (p.legendPosition === 'none') legend.show = false;
      else legend[p.legendPosition || 'top'] = 0;

      return {
        title: { text: p.title, left: 'center' },
        tooltip: { trigger: 'item' },
        legend,
        series: [{
          type: 'pie',
          radius: p.innerRadius ? [`${p.innerRadius}%`, '70%'] : '60%',
          data: parseData(p.data),
          label: { show: p.showLabel !== false },
        }],
      };
    });
    return () => {
      const { id, type, componentRef, config } = props;
      return (
        <div ref={componentRef} style={config?.style} data-id={id} data-type={type}>
          <div ref={chartRef} style={{ height: config.props?.height || '300px' }} />
        </div>
      );
    };
  },
});
