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
import { isSameRunDay, toPercent, toRunLabel } from '../utils';
import { chartOverlayClass, summaryCellClass, summaryLabelClass, summaryRowClass, summaryValueClass } from '../styles';

/**
 * 一个点能不能连到下一个点。
 *
 * 两种情况必须断线：① 该点没有 `usableRate`（迁移前的老 run 没测这个指标 ——
 * 画成 0 会看起来像「可用率暴跌」）；② 口径版本变了（两组数字不可比）。
 */
function isBreakBetween(current: AiEvalApi.RegressionPoint, next: AiEvalApi.RegressionPoint | undefined): boolean {
  if (!next) return true;
  return current.metricVersion !== next.metricVersion;
}

/**
 * 可用率趋势：同一张图上放「可用率」与「结构通过率」两条线。
 *
 * 两条线必须同时在场：结构通过率高而可用率低，说明页面「能编译但用不了」，
 * 只看一条会把这种最需要关注的退化藏起来。
 */
export default defineComponent({
  name: 'AiQualityRegressionTrendPanel',
  props: {
    points: { type: Array as PropType<AiEvalApi.RegressionPoint[]>, default: () => [] },
    loading: { type: Boolean, default: false },
    /** 相邻两次口径不同：整段不可比，图上方要提示 */
    crossMetricVersion: { type: Boolean, default: false },
  },
  setup(props) {
    const latest = computed(() => props.points[props.points.length - 1]);
    const sameDay = computed(() => isSameRunDay(props.points));
    /** 老 run 没有可用率：单独统计，用来解释「为什么线是断的」 */
    const legacyCount = computed(() => props.points.filter((point) => point.usableRate === null).length);
    const inconclusiveTotal = computed(() => props.points.reduce((sum, point) => sum + point.renderInconclusive, 0));

    const summaryItems = computed(() => [
      { label: '评测次数', value: String(props.points.length), unit: '次', help: CONCEPT_HELP.regressionRun },
      {
        label: '最新可用率',
        value: latest.value?.usableRate == null ? '—' : `${toPercent(latest.value.usableRate)}`,
        unit: latest.value?.usableRate == null ? '' : '%',
        help: CONCEPT_HELP.usableRate,
      },
      {
        label: '结构通过率',
        value:
          latest.value?.schemaValid == null || !latest.value.totalCases
            ? '—'
            : `${toPercent(latest.value.schemaValid / latest.value.totalCases)}`,
        unit: latest.value?.schemaValid == null ? '' : '%',
        help: CONCEPT_HELP.structureRateEval,
      },
    ]);

    const { containerRef } = useECharts(() => ({
      tooltip: {
        appendToBody: true,
        trigger: 'axis',
        formatter: (params: any) => {
          const list = Array.isArray(params) ? params : [params];
          const index = list[0]?.dataIndex ?? 0;
          const point = props.points[index];
          if (!point) return '';
          const lines = [
            `${point.runId}${point.metricVersion < 2 ? '（旧口径）' : ''}`,
            `可用率：${point.usableRate == null ? '未测' : `${toPercent(point.usableRate)}%`}`,
            `结构通过率：${
              point.schemaValid == null || !point.totalCases
                ? '—'
                : `${toPercent(point.schemaValid / point.totalCases)}%`
            }`,
            `用例数：${point.totalCases}`,
            ...(point.renderInconclusive > 0 ? [`渲染无结论：${point.renderInconclusive}`] : []),
            ...(point.observationGaps ? [`观察项：${point.observationGaps}`] : []),
          ];
          return lines.join('<br/>');
        },
        backgroundColor: 'var(--background-color-white)',
        borderColor: 'var(--border-color-light)',
        textStyle: { color: 'var(--foreground-color)' },
        axisPointer: { type: 'line', lineStyle: { color: 'var(--border-color)' } },
      },
      legend: {
        top: 0,
        left: 'center',
        itemWidth: 10,
        itemHeight: 10,
        icon: 'circle',
        textStyle: { color: 'var(--foreground-color-secondary)', fontSize: 11 },
      },
      grid: { left: 16, right: 16, top: 34, bottom: 4, containLabel: true },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: props.points.map((point) => toRunLabel(point, sameDay.value)),
        axisLine: { lineStyle: { color: 'var(--border-color-light)' } },
        axisTick: { show: false },
        axisLabel: { color: 'var(--foreground-color-secondary)', fontSize: 10, hideOverlap: true },
      },
      yAxis: {
        type: 'value',
        min: 0,
        max: 100,
        axisLabel: { color: 'var(--foreground-color-secondary)', fontSize: 10, formatter: '{value}%' },
        splitLine: { lineStyle: { color: 'var(--border-color-light)', type: 'dashed' } },
      },
      series: [
        {
          name: '可用率',
          type: 'line',
          smooth: false,
          showSymbol: true,
          symbolSize: 6,
          // null 处断线：老 run 未测可用率，连起来会伪造一段不存在的走势
          connectNulls: false,
          // 主题给所有折线默认开了 10% 面积填充；这条线常贴在 100%，填充会铺满绘图区
          areaStyle: { opacity: 0 },
          lineStyle: { width: 2, color: 'var(--primary-color)' },
          itemStyle: { color: 'var(--primary-color)' },
          data: props.points.map((point, index) => {
            if (point.usableRate == null) return null;
            // 口径切换处断开：两组数字不是同一个量
            return isBreakBetween(point, props.points[index + 1]) ? null : toPercent(point.usableRate);
          }),
        },
        {
          name: '结构通过率',
          type: 'line',
          smooth: false,
          showSymbol: true,
          symbolSize: 5,
          connectNulls: false,
          areaStyle: { opacity: 0 },
          lineStyle: { width: 2, type: 'dashed', color: 'var(--warning-color)' },
          itemStyle: { color: 'var(--warning-color)' },
          data: props.points.map((point, index) => {
            if (point.schemaValid == null || !point.totalCases) return null;
            return isBreakBetween(point, props.points[index + 1])
              ? null
              : toPercent(point.schemaValid / point.totalCases);
          }),
        },
      ],
    }));

    return () => (
      <PanelCard
        title="可用率趋势"
        titleHint={CONCEPT_HELP.regressionTrend}
        desc={`最近 ${props.points.length} 次评测，按 runId 正序`}
        icon={TrendingUp}
      >
        {{
          default: () => (
            <>
              <div class="relative">
                <div ref={containerRef} class="h-56" />
                {!props.loading && props.points.length === 0 ? (
                  <div class={chartOverlayClass}>
                    <EmptyState description="暂无趋势数据" hint="跑过多次评测后这里会出现折线" />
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
              {legacyCount.value > 0 || inconclusiveTotal.value > 0 ? (
                <p class="m-0 mt-2 text-[11px] leading-4 text-foreground-disabled">
                  {legacyCount.value > 0
                    ? `其中 ${legacyCount.value} 次是迁移前的评测，没有可用率数据（线在这里断开，不是 0）`
                    : ''}
                  {legacyCount.value > 0 && inconclusiveTotal.value > 0 ? '；' : ''}
                  {inconclusiveTotal.value > 0
                    ? `累计 ${inconclusiveTotal.value} 条因环境原因无法判断渲染（没测出结论，不是失败）`
                    : ''}
                </p>
              ) : null}
            </>
          ),
        }}
      </PanelCard>
    );
  },
});
