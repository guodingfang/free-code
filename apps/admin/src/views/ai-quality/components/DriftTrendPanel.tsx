import { computed, defineComponent } from 'vue';
import type { PropType } from 'vue';
import type { AiEvalApi } from '@/api';
import { useECharts } from '@free-code/plugins/echarts';
import TrendingUp from '~icons/lucide/trending-up';
import EmptyState from '@/components/EmptyState';
import { cn } from '@/utils/cn';
import ConceptHint from './ConceptHint';
import PanelCard from './PanelCard';
import { CONCEPT_HELP } from '../concepts';
import { formatScore, toPercent, toRunLabel } from '../utils';
import { chartOverlayClass, summaryCellClass, summaryLabelClass, summaryRowClass, summaryValueClass } from '../styles';

/**
 * 漂移趋势：Schema / 应用通过率与平均漂移分；通过率用百分比轴，漂移分 0–1 单独一条轴。
 */
export default defineComponent({
  name: 'AiQualityTrendPanel',
  props: {
    points: { type: Array as PropType<AiEvalApi.DriftTrendPoint[]>, default: () => [] },
    loading: { type: Boolean, default: false },
  },
  setup(props) {
    const latest = computed(() => props.points[props.points.length - 1]);

    const summaryItems = computed(() => [
      { label: '基线次数', value: String(props.points.length), unit: '次', help: CONCEPT_HELP.baseline },
      {
        label: '最新 Schema 通过率',
        value: latest.value ? `${toPercent(latest.value.schemaRate)}` : '—',
        unit: latest.value ? '%' : '',
        help: CONCEPT_HELP.schemaRate,
      },
      {
        label: '最新漂移分',
        value: latest.value ? formatScore(latest.value.avgDriftScore) : '—',
        unit: '',
        help: CONCEPT_HELP.driftScore,
      },
    ]);

    const { containerRef } = useECharts(() => ({
      tooltip: {
        trigger: 'axis',
        backgroundColor: 'var(--background-color-white)',
        borderColor: 'var(--border-color-light)',
        textStyle: { color: 'var(--foreground-color)' },
        axisPointer: { type: 'line', lineStyle: { color: 'var(--border-color)' } },
      },
      // 图例占顶部独立一条，grid.top 要让出图例高度，否则会压到双 Y 轴顶端的轴名
      legend: {
        top: 0,
        left: 'center',
        itemWidth: 10,
        itemHeight: 10,
        icon: 'circle',
        textStyle: { color: 'var(--foreground-color-secondary)', fontSize: 11 },
      },
      grid: { left: 8, right: 8, top: 34, bottom: 4, containLabel: true },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: props.points.map((point) => toRunLabel(point)),
        axisLine: { lineStyle: { color: 'var(--border-color-light)' } },
        axisTick: { show: false },
        axisLabel: { color: 'var(--foreground-color-secondary)', fontSize: 10, hideOverlap: true },
      },
      yAxis: [
        {
          type: 'value',
          name: '通过率',
          nameTextStyle: { color: 'var(--foreground-color-secondary)', fontSize: 10 },
          min: 0,
          max: 100,
          axisLabel: { color: 'var(--foreground-color-secondary)', fontSize: 10, formatter: '{value}%' },
          splitLine: { lineStyle: { color: 'var(--border-color-light)', type: 'dashed' } },
        },
        {
          type: 'value',
          name: '漂移分',
          nameTextStyle: { color: 'var(--foreground-color-secondary)', fontSize: 10 },
          min: 0,
          max: 1,
          axisLabel: { color: 'var(--foreground-color-secondary)', fontSize: 10, formatter: '{value}' },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: 'Schema 通过率',
          type: 'line',
          smooth: true,
          showSymbol: false,
          symbolSize: 6,
          lineStyle: { width: 2, color: 'var(--primary-color)' },
          itemStyle: { color: 'var(--primary-color)' },
          data: props.points.map((point) => toPercent(point.schemaRate)),
        },
        {
          name: '应用通过率',
          type: 'line',
          smooth: true,
          showSymbol: false,
          symbolSize: 6,
          lineStyle: { width: 2, color: 'var(--success-color)' },
          itemStyle: { color: 'var(--success-color)' },
          data: props.points.map((point) => toPercent(point.applyRate)),
        },
        {
          name: '平均漂移分',
          type: 'line',
          yAxisIndex: 1,
          smooth: true,
          showSymbol: false,
          symbolSize: 6,
          lineStyle: { width: 2, type: 'dashed', color: 'var(--warning-color)' },
          itemStyle: { color: 'var(--warning-color)' },
          data: props.points.map((point) => Number(point.avgDriftScore) || 0),
        },
      ],
    }));

    return () => (
      <PanelCard
        title="漂移趋势"
        titleHint={CONCEPT_HELP.trend}
        desc={`最近 ${props.points.length} 次基线，按 runId 正序`}
        icon={TrendingUp}
      >
        {{
          default: () => (
            <>
              <div class="relative">
                <div ref={containerRef} class="h-56" />
                {!props.loading && props.points.length === 0 ? (
                  <div class={chartOverlayClass}>
                    <EmptyState description="暂无趋势数据" hint="后端跑完多次基线后这里会出现折线" />
                  </div>
                ) : null}
              </div>
              <div class={summaryRowClass}>
                {summaryItems.value.map((item) => (
                  <div key={item.label} class={summaryCellClass}>
                    <span class={cn(summaryLabelClass, 'flex items-center gap-1')}>
                      {item.label}
                      <ConceptHint content={item.help} />
                    </span>
                    <span class={summaryValueClass}>
                      {item.value}
                      {item.unit ? (
                        <span class="ml-1 text-[11px] font-normal text-foreground-secondary">{item.unit}</span>
                      ) : null}
                    </span>
                  </div>
                ))}
              </div>
            </>
          ),
        }}
      </PanelCard>
    );
  },
});
