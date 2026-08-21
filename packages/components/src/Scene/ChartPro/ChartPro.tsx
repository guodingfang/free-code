import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { useECharts, useOptions } from '@free-code/plugins';
import type { ChartOptions } from '@free-code/plugins';

export default defineComponent<ComponentType & { componentRef: any }>({
  props: { ...BaseComponent.props },
  setup(props) {
    const { renderOptions } = useOptions();

    const buildOptions = () => {
      const p = props.config?.props || {};
      const grids = p.grids as any[] | undefined;
      const xAxis = typeof p.xAxis === 'string'
        ? p.xAxis.split(',').map((s: string) => s.trim())
        : p.xAxis || [];

      const data = (grids || []).map((g: any) => ({
        title: g.title || undefined,
        unit: g.unit?.filter(Boolean).length ? g.unit : undefined,
        series: (g.series || []).map((s: any) => ({
          type: s.type || 'bar',
          name: s.name,
          data: s.data || [],
          yAxis: s.yAxis || 'left',
          stack: s.stack || undefined,
          ...(p.showMark ? { markPoint: ['min', 'max'] as const, markLine: ['average'] as const } : {}),
          ...(s.color ? { itemStyle: { color: s.color }, lineStyle: { color: s.color } } : {}),
        })),
      }));

      return renderOptions({
        xAxis,
        data,
        config: {
          showZoom: p.showZoom !== false,
          showTooltip: p.showTooltip !== false,
          showTitle: data.some((d: any) => d.title),
          showLegend: data.some((d: any) => d.series?.length > 1),
        },
      } as ChartOptions);
    };

    const { containerRef: chartRef } = useECharts(buildOptions);
    return () => {
      const { id, type, componentRef, config } = props;
      return (
        <div ref={componentRef} style={config?.style} data-id={id} data-type={type}>
          <div ref={chartRef} style={{ height: config.props?.height || '400px' }} />
        </div>
      );
    };
  },
});
