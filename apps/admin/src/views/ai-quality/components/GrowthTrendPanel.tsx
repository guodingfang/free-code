import { computed, defineComponent } from 'vue';
import type { PropType } from 'vue';
import TriangleAlert from '~icons/lucide/triangle-alert';
import { useECharts } from '@free-code/plugins/echarts';
import EmptyState from '@/components/EmptyState';
import type { GrowthTrend, GrowthTrendPoint } from '@/api';

import ConceptHint from '../components/ConceptHint';
import { CONCEPT_HELP } from '../concepts';
import { formatScore, toPercent } from '../utils';
import { chartOverlayClass } from '../styles';

/** 日期键按 UTC 算，避免夏令时/时区把某天整体挪一格 */
function shiftDay(date: string, delta: number): string {
  const [year, month, day] = date.split('-').map(Number);
  if (!year || !month || !day) return date;
  return new Date(Date.UTC(year, month - 1, day) + delta * 86_400_000).toISOString().slice(0, 10);
}

function todayKey(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

/**
 * 质量趋势折线（零校验错误率 + 警示率）。
 *
 * 两条硬规则：
 * 1. **按指纹断线**：指纹 = 模型 + prompt 版本 + 场景，一变就代表生成条件换了，
 *    不断开会画出一条虚假的连续上升/下降曲线；
 * 2. **缺失日不能补 0**：接口只返回有样本的日期。自己按 `windowDays` 补齐日期轴时，
 *    缺失日要标灰且该点留 null —— 填 0 会让「埋点没接上」看起来像「质量崩了」。
 */
export default defineComponent({
  name: 'AiQualityGrowthTrend',
  props: {
    trend: { type: Object as PropType<GrowthTrend | null>, default: null },
    loading: { type: Boolean, default: false },
  },
  setup(props) {
    const points = computed<GrowthTrendPoint[]>(() => props.trend?.points ?? []);

    /** 指纹分段：相邻点指纹不同就切段（段内一定同指纹） */
    const segments = computed(() => {
      const groups: GrowthTrendPoint[][] = [];
      points.value.forEach((point) => {
        const last = groups[groups.length - 1];
        if (!last || last[last.length - 1]?.fingerprintHash !== point.fingerprintHash) {
          groups.push([point]);
          return;
        }
        groups[groups.length - 1] = [...last, point];
      });
      return groups;
    });

    const pointByDate = computed(() => {
      const map = new Map<string, GrowthTrendPoint>();
      points.value.forEach((point) => map.set(point.date, point));
      return map;
    });

    /**
     * 连续日期轴：窗口结束于「今天」与「最后一个点」中较晚的那个。
     * 只在有样本的日期画点，其余日期是「无数据」而不是 0。
     */
    const axisDates = computed(() => {
      const list = points.value;
      if (!list.length) return [];
      const firstDate = list[0].date;
      const lastDate = list.at(-1)!.date;
      const windowDays = Math.max(props.trend?.windowDays ?? 0, list.length);
      const fromWindow = shiftDay(todayKey(), -(windowDays - 1));
      const start = fromWindow < firstDate ? fromWindow : firstDate;
      const end = todayKey() > lastDate ? todayKey() : lastDate;
      const dates: string[] = [];
      for (let cursor = start; cursor <= end;) {
        dates.push(cursor);
        const next = shiftDay(cursor, 1);
        // 日期串不是 YYYY-MM-DD 时 shiftDay 会原样返回：必须 break，否则死循环
        if (next === cursor || dates.length > 400) break;
        cursor = next;
      }
      return dates;
    });

    const missingDates = computed(() => {
      const set = new Set<string>();
      axisDates.value.forEach((date) => {
        if (!pointByDate.value.has(date)) set.add(date);
      });
      return set;
    });

    const latest = computed(() => points.value.at(-1) ?? null);

    const { containerRef } = useECharts(() => {
      const dates = axisDates.value;
      const sparse = dates.length <= 7;
      const structureColor = 'var(--primary-color, #2a78d6)';
      const warningColor = 'var(--warning-color, #e6a23c)';

      /**
       * 指纹变化日：这些日期要画竖虚线，提示「跨过它前后不可比」。
       * 原来是把每天切成独立一段来"断线"，但指纹几乎天天变，
       * 结果只剩孤立的点、tooltip 还被拆成 N 组重复行。
       */
      const changeDates = segments.value
        .slice(1)
        .map((segment) => segment[0]?.date)
        .filter((date): date is string => !!date);

      /** 整条日期轴上的取值：缺数据是 null（断线，不补 0） */
      const pickOf = (pick: (point: GrowthTrendPoint) => number | null) =>
        dates.map((date) => {
          const point = pointByDate.value.get(date);
          const rate = point ? pick(point) : null;
          return rate == null ? null : Math.round(rate * 1000) / 10;
        });

      const breakLine = {
        silent: true,
        symbol: 'none' as const,
        label: { show: false },
        lineStyle: {
          type: 'dashed' as const,
          width: 1,
          color: 'var(--border-color-strong, #a1a1aa)',
        },
        // 多个变化日 = 多条竖虚线，都挂在第一条指标上，避免画两遍
        data: changeDates.map((date) => ({ xAxis: date })),
      };

      const lineSeries = [
        {
          type: 'line' as const,
          smooth: true,
          showSymbol: true,
          symbolSize: sparse ? 8 : 6,
          connectNulls: false,
          // 100% 的点正好落在网格上沿，默认会被裁掉一半
          clip: false,
          name: '零校验错误率',
          data: pickOf((point) => point.structureRate ?? point.errorFreeRate),
          color: structureColor,
          lineStyle: { width: 2, color: structureColor },
          itemStyle: { color: structureColor },
          markLine: breakLine,
        },
        {
          type: 'line' as const,
          smooth: true,
          showSymbol: true,
          symbolSize: sparse ? 8 : 6,
          connectNulls: false,
          clip: false,
          name: '警示率',
          // 警示率只在成功样本上有意义；缺失保持 null
          data: pickOf((point) => point.warningRate),
          color: warningColor,
          lineStyle: { width: 2, type: 'dashed' as const, color: warningColor },
          itemStyle: { color: warningColor },
        },
      ];

      return {
        grid: { left: 8, right: 40, top: 30, bottom: 4, containLabel: true },
        // 图表在滚动面板里，浮层必须挂到 body，否则被容器裁掉
        tooltip: {
          trigger: 'axis',
          appendToBody: true,
          // 缺失日是 null：显示「无样本」，不要显示成 0 或一个空的短横线
          formatter: (params: unknown) => {
            const list = (Array.isArray(params) ? params : [params]) as Array<{
              axisValue?: string;
              seriesName?: string;
              value?: unknown;
              marker?: string;
            }>;
            const date = list[0]?.axisValue ?? '';
            const lines = list
              .filter((item) => item.seriesName)
              .map((item) => {
                const raw = item.value;
                const text = raw == null || raw === '-' ? '无样本' : `${raw}%`;
                return `${item.marker ?? ''}${item.seriesName}&nbsp;&nbsp;<b>${text}</b>`;
              });
            return [`<b>${date}</b>`, ...lines].join('<br/>');
          },
        },
        legend: { top: 0, right: 0, itemWidth: 14, itemHeight: 6 },
        xAxis: {
          type: 'category',
          boundaryGap: false,
          data: dates,
          axisLabel: {
            fontSize: 10,
            hideOverlap: true,
            // 缺失日标灰：文字里用 rich 片段，颜色照样走 token
            formatter: (value: string) =>
              missingDates.value.has(value) ? `{noData|${value.slice(5)}}` : value.slice(5),
            rich: { noData: { color: 'var(--foreground-color-disabled, #a1a1aa)' } },
          },
        },
        yAxis: {
          type: 'value',
          min: 0,
          max: 100,
          splitLine: { lineStyle: { type: 'dashed' as const } },
          axisLabel: { fontSize: 10, formatter: '{value}%' },
        },
        series: lineSeries,
      };
    });

    return () => {
      const empty = points.value.length === 0 || (props.trend?.sampleCount ?? 0) === 0;
      return (
        <div class="flex min-h-0 flex-col">
          <div class="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1">
            <span class="text-[13px] font-semibold leading-5 text-foreground-emphasis">质量趋势</span>
            <ConceptHint content={CONCEPT_HELP.trend} />
            <span class="text-[11px] leading-4 text-foreground-disabled">
              按天聚合；生成条件（模型 / prompt / 场景）变化处标竖虚线，没有生成的那天不补 0
            </span>
          </div>
          <div class="relative h-[240px] w-full">
            <div ref={containerRef} class="size-full" />
            {empty && !props.loading ? (
              <div class={chartOverlayClass}>
                <EmptyState description="窗口内没有生成记录" />
              </div>
            ) : null}
          </div>
          {props.trend?.fingerprintChanged ? (
            <p class="mt-1 flex items-start gap-1.5 text-[11px] leading-4 text-warning">
              <TriangleAlert class="mt-0.5 size-3 shrink-0" />
              窗口内生成条件（模型 / prompt / 场景）变过，前后两段不可比。
            </p>
          ) : null}
          {empty ? null : (
            <p class="text-[11px] leading-4 text-foreground-disabled">
              最新点 {latest.value?.date || '—'}：零校验错误率{' '}
              {latest.value == null || (latest.value.structureRate ?? latest.value.errorFreeRate) == null
                ? '—'
                : `${toPercent((latest.value.structureRate ?? latest.value.errorFreeRate)!)}%`}
              ，警示率 {latest.value?.warningRate == null ? '—' : `${toPercent(latest.value.warningRate)}%`}
              ，平均警告 {latest.value?.avgWarnings == null ? '—' : formatScore(latest.value.avgWarnings)}
              {missingDates.value.size ? ` · 窗口内 ${missingDates.value.size} 天没有生成（标灰）` : ''}
            </p>
          )}
        </div>
      );
    };
  },
});
