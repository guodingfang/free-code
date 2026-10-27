import { computed, defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { useECharts, useOptions } from '@free-code/plugins/echarts';
import type { ChartOptions } from '@free-code/plugins/echarts';

/** 解析 xAxis：兼容字符串（逗号分隔）与数组 */
const parseXAxis = (xAxis: unknown): string[] => {
  if (typeof xAxis === 'string') return xAxis.split(',').map((segment: string) => segment.trim());
  return (xAxis as string[]) || [];
};

/** 只保留对象项：结构脚本产出的数组来自用户代码，null / 标量项不该让渲染链抛错 */
const safeArray = (value: unknown): any[] =>
  Array.isArray(value) ? value.filter((item: any) => item && typeof item === 'object') : [];

/**
 * 「保留结构，API 填数」（对齐 TablePro）：不替换已配置的 grids，
 * 仅对配置了 field 的系列，按 API 记录取 row[field] 填入 data；
 * 无 field 的系列保留静态数据。数据未就绪时映射系列为空数组。
 */
const fillSeriesFromData = (grids: any[], list: any[]): any[] => {
  const hasData = Array.isArray(list);
  return grids.map((grid: any) => ({
    ...grid,
    series: safeArray(grid.series).map((series: any) =>
      series.field
        ? { ...series, data: hasData ? list.map((row: any) => Number(row?.[series.field] ?? 0)) : [] }
        : series,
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
      const configProps = props.config?.props || {};
      const hasApi = !!props.config?.api?.apiId;
      const apiData = hasApi ? configProps.data : undefined;
      const xField = (configProps.xField || '') as string;
      const dataField = (configProps.dataField || '') as string;

      let xAxis = parseXAxis(configProps.xAxis);
      // 结构脚本理论上只会产出数组（非数组已在 resolveConfig 回落），这里再兜一层防止页面数据被手改
      let grids = safeArray(configProps.grids);
      const list = extractList(apiData, dataField);

      if (hasApi) {
        // TablePro 式：配置了 field 的系列按 API 记录填数，无 field 保留静态
        grids = fillSeriesFromData(grids, list || []);
        // X 轴：绑定数据源且配置 xField → 取 API 记录字段；否则沿用配置 xAxis
        if (Array.isArray(list) && xField) {
          xAxis = list.map((row: any) => row?.[xField]).filter((value: any) => value !== undefined && value !== null);
        }
        // 系列动态显隐：从 API 数据中读取 configField 指定的字段，过滤 visible: false 的系列
        const configField = (configProps.configField || '') as string;
        const configData =
          configField && apiData && typeof apiData === 'object' && !Array.isArray(apiData)
            ? apiData[configField]
            : undefined;
        if (configData && typeof configData === 'object') {
          grids = grids.map((grid: any) => ({
            ...grid,
            series: safeArray(grid.series).filter((series: any) => {
              const seriesConfig = configData[series.field];
              return !seriesConfig || seriesConfig.visible !== false;
            }),
          }));
        }
      }

      const chartData = (grids || []).map((grid: any) => ({
        title: grid.title || undefined,
        unit: grid.unit?.filter(Boolean).length ? grid.unit : undefined,
        series: safeArray(grid.series).map((series: any) => ({
          type: series.type || 'bar',
          name: series.name,
          data: series.data || [],
          yAxis: series.yAxis || 'left',
          stack: series.stack || undefined,
          ...(configProps.showMark ? { markPoint: ['min', 'max'] as const, markLine: ['average'] as const } : {}),
          ...(series.color ? { itemStyle: { color: series.color }, lineStyle: { color: series.color } } : {}),
        })),
      }));

      return renderOptions({
        xAxis,
        data: chartData,
        config: {
          showZoom: configProps.showZoom !== false,
          showTooltip: configProps.showTooltip !== false,
          showTitle: chartData.some((group: any) => group.title),
          showLegend: chartData.some((group: any) => group.series?.length > 1),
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
      const state = apiState.value;

      return (
        <div ref={componentRef} style={config?.style} data-id={id} data-type={type}>
          <div style={{ position: 'relative', height: '100%' }}>
            <div ref={chartRef} style={{ height: '100%' }} />
            {state?.loading ? (
              <div style={overlayStyle}>
                <span>图表数据加载中…</span>
              </div>
            ) : null}
            {state?.error ? (
              <div style={overlayStyle}>
                <span style={{ color: 'var(--danger-color)' }}>
                  数据加载失败：{state.error?.message || String(state.error)}
                </span>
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
  color: 'var(--foreground-color-secondary)',
  background: 'color-mix(in srgb, var(--background-color) 60%, transparent)',
};
