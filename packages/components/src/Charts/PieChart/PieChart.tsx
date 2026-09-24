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
      const legend: any = { show: true };
      if (configProps.legendPosition === 'none') legend.show = false;
      else legend[configProps.legendPosition || 'top'] = 0;

      return {
        title: { text: configProps.title, left: 'center' },
        tooltip: { trigger: 'item' },
        legend,
        series: [{
          type: 'pie',
          radius: configProps.innerRadius ? [`${configProps.innerRadius}%`, '70%'] : '60%',
          data: parseData(configProps.data),
          label: { show: configProps.showLabel !== false },
        }],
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
