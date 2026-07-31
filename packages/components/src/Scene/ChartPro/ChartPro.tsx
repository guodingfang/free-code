import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { useECharts } from '@free-code/plugins';

export default defineComponent<ComponentType & { componentRef: any }>({
  props: { ...BaseComponent.props },
  setup(props) {
    const { id, type, componentRef, config } = props;
    const p = config.props || {};
    const chartRef = useECharts(() => {
      const legend: any = { show: p.series?.length > 1, top: 0 };
      return {
        title: { text: p.title },
        tooltip: { trigger: 'axis' },
        legend: p.series?.length > 1 ? legend : undefined,
        grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
        xAxis: { type: 'category', data: p.xAxis || [] },
        yAxis: { type: 'value' },
        series: (p.series || []).map((s: any) => ({
          ...s, type: p.chartType || 'bar',
          ...(p.stack ? { stack: 'total' } : {}),
        })),
      };
    });
    return () => (
      <div ref={componentRef} style={config?.style} data-id={id} data-type={type}>
        <div ref={chartRef} style={{ height: p.height || '350px' }} />
      </div>
    );
  },
});
