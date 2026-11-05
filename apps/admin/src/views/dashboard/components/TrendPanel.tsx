import { computed, defineComponent } from 'vue';
import type { PropType } from 'vue';
import type { DashboardApi } from '@/api';
import { useECharts } from '@free-code/plugins/echarts';
import TrendingUp from '~icons/lucide/trending-up';
import { cn } from '@/utils/cn';
import EmptyState from '@/components/EmptyState';
import PanelCard from './PanelCard';
import { TREND_RANGES } from '../constants';
import { formatNumber, summarizeTrend, toMonthDayLabel } from '../utils';
import {
  chartOverlayClass,
  rangeItemActiveClass,
  rangeItemClass,
  rangeItemIdleClass,
  rangeSwitchClass,
  summaryCellClass,
  summaryLabelClass,
  summaryRowClass,
  summaryValueClass,
} from '../styles';

/**
 * 访问趋势。
 *
 * 右上角是区间切换（7 / 30 天，对应后端 `days` 参数），底部把区间摘要摊开：
 * 只看曲线看不出量级，合计 / 日均 / 峰值是这一块最值得补的三个数。
 */
export default defineComponent({
  name: 'DashboardTrendPanel',
  props: {
    points: { type: Array as PropType<DashboardApi.VisitTrendPoint[]>, default: () => [] },
    days: { type: Number, default: 30 },
    loading: { type: Boolean, default: false },
  },
  emits: ['change'],
  setup(props, { emit }) {
    const summary = computed(() => summarizeTrend(props.points, props.days));

    const summaryItems = computed(() => [
      { label: '区间合计', value: summary.value.total, unit: '次' },
      { label: '日均', value: summary.value.average, unit: '次 / 天' },
      { label: '单日峰值', value: summary.value.peak, unit: '次' },
    ]);

    const { containerRef } = useECharts(() => ({
      tooltip: {
        trigger: 'axis',
        backgroundColor: 'var(--background-color-white)',
        borderColor: 'var(--border-color-light)',
        textStyle: { color: 'var(--foreground-color)' },
        axisPointer: { type: 'line', lineStyle: { color: 'var(--border-color)' } },
      },
      // containLabel 让左侧刻度宽度自动让位，长数字不会顶出容器
      grid: { left: 8, right: 16, top: 16, bottom: 8, containLabel: true },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: props.points.map((point) => toMonthDayLabel(point.date)),
        axisLine: { lineStyle: { color: 'var(--border-color-light)' } },
        axisTick: { show: false },
        axisLabel: { color: 'var(--foreground-color-secondary)', fontSize: 11, hideOverlap: true },
      },
      yAxis: {
        type: 'value',
        // 访问量是整数，别让刻度出现 0.5
        minInterval: 1,
        splitLine: { lineStyle: { color: 'var(--border-color-light)', type: 'dashed' } },
        axisLabel: { color: 'var(--foreground-color-secondary)', fontSize: 11 },
      },
      series: [
        {
          name: '访问量',
          type: 'line',
          smooth: true,
          showSymbol: false,
          symbolSize: 6,
          lineStyle: { width: 2, color: 'var(--primary-color)' },
          itemStyle: { color: 'var(--primary-color)' },
          areaStyle: { color: 'var(--primary-color)', opacity: 0.12 },
          data: props.points.map((point) => Number(point.visits) || 0),
        },
      ],
    }));

    return () => (
      <PanelCard title="访问趋势" desc={`最近 ${props.days} 天的页面访问量`} icon={TrendingUp}>
        {{
          action: () => (
            <div class={rangeSwitchClass}>
              {TREND_RANGES.map((range) => (
                <button
                  key={range.value}
                  type="button"
                  class={cn(rangeItemClass, props.days === range.value ? rangeItemActiveClass : rangeItemIdleClass)}
                  onClick={() => emit('change', range.value)}
                >
                  {range.label}
                </button>
              ))}
            </div>
          ),
          default: () => (
            <>
              <div class="relative">
                <div ref={containerRef} class="h-52" />
                {!props.loading && props.points.length === 0 ? (
                  <div class={chartOverlayClass}>
                    <EmptyState description="暂无访问数据" hint="页面被访问后这里会出现趋势" />
                  </div>
                ) : null}
              </div>
              <div class={summaryRowClass}>
                {summaryItems.value.map((item) => (
                  <div key={item.label} class={summaryCellClass}>
                    <span class={summaryLabelClass}>{item.label}</span>
                    <span class={summaryValueClass}>
                      {formatNumber(item.value)}
                      <span class="ml-1 text-[11px] font-normal text-foreground-secondary">{item.unit}</span>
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
