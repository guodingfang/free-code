import { computed, defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { useECharts, useOptions } from '@free-code/plugins/echarts';
import type { ChartOptions } from '@free-code/plugins/echarts';

/** 解析 xAxis：兼容字符串（逗号分隔）与数组 */
const parseXAxis = (xAxis: unknown): string[] => {
  if (typeof xAxis === 'string') return xAxis.split(',').map((s: string) => s.trim());
  return (xAxis as string[]) || [];
};

/**
 * 「保留结构，API 填数」（对齐 TablePro）：不替换已配置的 grids，
 * 仅对配置了 field 的系列，按 API 记录取 row[field] 填入 data；
 * 无 field 的系列保留静态数据。数据未就绪时映射系列为空数组。
 */
const fillSeriesFromData = (grids: any[], list: any[]): any[] => {
  const hasData = Array.isArray(list);
  return grids.map((g: any) => ({
    ...g,
    series: (g.series || []).map((s: any) =>
      s.field ? { ...s, data: hasData ? list.map((row: any) => Number(row?.[s.field] ?? 0)) : [] } : s,
    ),
  }));
};

/** 从 apiData 中提取数组：优先 dataField 指定的字段，其次兼容纯数组 */
const extractList = (apiData: any, dataField?: string): any[] | undefined => {
  if (Array.isArray(apiData)) return apiData;
  if (dataField && apiData && typeof apiData === 'object') return apiData[dataField];
  return undefined;
};

export default defineComponent<ComponentType & { componentRef: any }>({
  props: { ...BaseComponent.props },
  setup(props) {
    const { renderOptions } = useOptions();

    const buildOptions = () => {
      const p = props.config?.props || {};
      const hasApi = !!props.config?.api?.apiId;
      const apiData = hasApi ? p.data : undefined;
      const xField = (p.xField || '') as string;
      const dataField = (p.dataField || '') as string;

      let xAxis = parseXAxis(p.xAxis);
      let grids = p.grids || [];
      const list = extractList(apiData, dataField);

      if (hasApi) {
        // TablePro 式：配置了 field 的系列按 API 记录填数，无 field 保留静态
        grids = fillSeriesFromData(grids, list || []);
        // X 轴：绑定数据源且配置 xField → 取 API 记录字段；否则沿用配置 xAxis
        if (Array.isArray(list) && xField) {
          xAxis = list.map((row: any) => row?.[xField]).filter((v: any) => v !== undefined && v !== null);
        }
        // 系列动态显隐：从 API 数据中读取 configField 指定的字段，过滤 visible: false 的系列
        const configField = (p.configField || '') as string;
        const configData =
          configField && apiData && typeof apiData === 'object' && !Array.isArray(apiData)
            ? apiData[configField]
            : undefined;
        if (configData && typeof configData === 'object') {
          grids = grids.map((g: any) => ({
            ...g,
            series: (g.series || []).filter((s: any) => {
              const cfg = configData[s.field];
              return !cfg || cfg.visible !== false;
            }),
          }));
        }
      }

      const chartData = (grids || []).map((g: any) => ({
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
        data: chartData,
        config: {
          showZoom: p.showZoom !== false,
          showTooltip: p.showTooltip !== false,
          showTitle: chartData.some((d: any) => d.title),
          showLegend: chartData.some((d: any) => d.series?.length > 1),
        },
      } as ChartOptions);
    };

    const { containerRef: chartRef } = useECharts(buildOptions);

    // 绑定 API 时的加载 / 错误态（未绑定数据源返回 null）
    const apiState = computed(() => {
      if (!props.config?.api?.apiId) return null;
      return {
        loading: !!props.config?.props?.loading,
        error: props.config?.props?.error as any,
      };
    });

    return () => {
      const { id, type, componentRef, config } = props;
      const st = apiState.value;

      return (
        <div ref={componentRef} style={config?.style} data-id={id} data-type={type}>
          <div style={{ position: 'relative', height: '100%' }}>
            <div ref={chartRef} style={{ height: '100%' }} />
            {st?.loading ? (
              <div style={overlayStyle}>
                <span>图表数据加载中…</span>
              </div>
            ) : null}
            {st?.error ? (
              <div style={overlayStyle}>
                <span style={{ color: '#f56c6c' }}>数据加载失败：{st.error?.message || String(st.error)}</span>
              </div>
            ) : null}
          </div>
        </div>
      );
    };
  },
});

const overlayStyle: Record<string, string> = {
  position: 'absolute',
  inset: '0',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontSize: '13px',
  color: '#909399',
  background: 'rgba(255, 255, 255, 0.6)',
};
