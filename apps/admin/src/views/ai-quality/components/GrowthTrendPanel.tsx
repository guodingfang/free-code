import { computed, defineComponent } from 'vue';
import type { PropType } from 'vue';
import { useECharts } from '@free-code/plugins/echarts';
import EmptyState from '@/components/EmptyState';
import type { GrowthTrend } from '@/api';

import ConceptHint from '../components/ConceptHint';
import { CONCEPT_HELP } from '../concepts';
import { formatScore, toPercent } from '../utils';
import { chartOverlayClass } from '../styles';

/**
 * 成长趋势折线。
 *
 * **必须按指纹断线**：指纹 = 模型 + prompt 版本 + 场景，一变就代表生成条件换了，
 * 前后不可比。不断开会画出一条虚假的连续下降/上升曲线。
 */
export default defineComponent({
  name: 'AiQualityGrowthTrend',
  props: {
    trend: { type: Object as PropType<GrowthTrend | null>, default: null },
    loading: { type: Boolean, default: false },
  },
  setup(props) {
    /**
     * 相邻点指纹不同就切段。
     *
     * ⚠️ 两段**不能共享断点**：共享会让同一段里出现两个不同指纹的点，
     * 画出来的线正好跨过断点，等于又把不可比的两段连起来了。
     * 各段只含自己指纹的点，段与段之间靠一条竖分隔线标注。
     */
    const segments = computed(() => {
      const points = props.trend?.points ?? [];
      const groups: Array<typeof points> = [];
      points.forEach((point) => {
        const last = groups[groups.length - 1];
        if (!last || last[last.length - 1]?.fingerprintHash !== point.fingerprintHash) {
          groups.push([point]);
          return;
        }
        groups[groups.length - 1] = [...last, point];
      });
      return groups;
    });

    const latest = computed(() => (props.trend?.points ?? []).at(-1) ?? null);

    /** 用 `as const` 收窄 `type`，否则字面量会被推成 string，与 EChartsOption 的联合类型不符 */
    const { containerRef } = useECharts(() => {
      const all = props.trend?.points ?? [];
      const dates = all.map((point) => point.date);
      const sparse = all.length <= 6;
      const series = segments.value.map((segment, index) => {
        const startIndex = all.findIndex((point) => point.date === segment[0]?.date);
        // 每段按全局日期占位，保证 x 轴连续；非本段的点用 null 留空
        const rateData = dates.map((_, position) => {
          const offset = position - startIndex;
          if (offset < 0 || offset >= segment.length) return null;
          // structureRate 是 errorFreeRate 的语义化别名；两者都可能为 null（当日无成功样本）
          const point = segment[offset];
          const rate = point ? (point.structureRate ?? point.errorFreeRate) : null;
          // null 必须保留：画成 0 会画出「质量崩塌」的假点
          return rate == null ? null : Math.round(rate * 1000) / 10;
        });
        return {
          name: `结构合法率 ${index + 1}`,
          type: 'line' as const,
          smooth: true,
          showSymbol: true,
          symbolSize: sparse ? 8 : 6,
          // 不许跨 null 连线，否则又会把断点两侧连起来
          connectNulls: false,
          data: rateData,
          lineStyle: { width: 2 },
          ...(index > 0
            ? {
                markLine: {
                  silent: true,
                  symbol: 'none',
                  // 默认会画出轴值标签，和 x 轴标签叠在一起
                  label: { show: false },
                  lineStyle: { type: 'dashed' as const, width: 1 },
                  data: [{ xAxis: segment[0]?.date }],
                },
              }
            : {}),
        };
      });
      return {
        grid: { left: 8, right: 40, top: 18, bottom: 4, containLabel: true },
        tooltip: { trigger: 'axis' },
        xAxis: {
          type: 'category',
          boundaryGap: false,
          data: dates,
          axisLabel: { fontSize: 10, hideOverlap: true },
        },
        yAxis: {
          type: 'value',
          min: 0,
          max: 100,
          splitLine: { lineStyle: { type: 'dashed' as const } },
          axisLabel: { fontSize: 10, formatter: '{value}%' },
        },
        series,
      };
    });

    return () => {
      const points = props.trend?.points ?? [];
      const empty = points.length === 0 || (props.trend?.sampleCount ?? 0) === 0;
      return (
        <div class="flex min-h-0 flex-col">
          <div class="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1">
            <span class="text-[13px] font-semibold leading-5 text-foreground-emphasis">结构合法率趋势</span>
            <ConceptHint content={CONCEPT_HELP.trend} />
            <span class="text-[11px] leading-4 text-foreground-disabled">
              按天聚合；生成条件（模型 / prompt / 场景）变化处会断开，前后不可比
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
          {empty ? null : (
            <p class="text-[11px] leading-4 text-foreground-disabled">
              最新点 {latest.value?.date || '—'}：结构合法率{' '}
              {latest.value == null || (latest.value.structureRate ?? latest.value.errorFreeRate) == null
                ? '—'
                : `${toPercent((latest.value.structureRate ?? latest.value.errorFreeRate)!)}%`}
              ，平均告警 {latest.value?.avgWarnings == null ? '—' : formatScore(latest.value.avgWarnings)}
            </p>
          )}
        </div>
      );
    };
  },
});
