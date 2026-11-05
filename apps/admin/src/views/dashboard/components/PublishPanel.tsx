import { computed, defineComponent, ref } from 'vue';
import type { PageStatus } from '@free-code/types';
import PieChart from '~icons/lucide/pie-chart';
import { cn } from '@/utils/cn';
import EmptyState from '@/components/EmptyState';
import { STATUS_LABEL } from '@/views/pages/constants';
import PanelCard from './PanelCard';
import { PAGE_STATUS_COLOR, PAGE_STATUS_DOT, PAGE_STATUS_ORDER } from '../constants';
import { formatNumber, percentageOf } from '../utils';
import {
  panelCenterClass,
  statusCountClass,
  statusDotClass,
  statusDonutCenterClass,
  statusDonutLabelClass,
  statusDonutSegmentClass,
  statusDonutSvgClass,
  statusDonutTotalClass,
  statusDonutWrapClass,
  statusLabelClass,
  statusLegendClass,
  statusPercentClass,
  statusRowClass,
  statusRowMutedClass,
} from '../styles';

const DONUT_RADIUS = 42;
const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS;
/** 环与环之间的视觉缝隙（viewBox 单位），单状态时不留缝 */
const SEGMENT_GAP = 2;

/**
 * 页面状态分布：三态数量均由列表接口按 status 过滤取 total（stats 的 pageCount 与列表对不上）。
 *
 * 环形图 + 图例：圆心直接给页面总数，比「一堆数字 + 细进度条」更像一个分布面板；
 * 图例行悬停时弱化其余环段，把颜色和状态对应起来。
 */
export default defineComponent({
  name: 'DashboardPublishPanel',
  props: {
    published: { type: Number, default: 0 },
    draft: { type: Number, default: 0 },
    offline: { type: Number, default: 0 },
    loading: { type: Boolean, default: false },
  },
  setup(props) {
    const total = computed(() => props.published + props.draft + props.offline);
    const hoveredStatus = ref<PageStatus | null>(null);

    // start 是这一段在整圆上的起点比例，SVG 用 dashoffset 把它推到该起点的位置
    const segments = computed(() => {
      const counts = { published: props.published, draft: props.draft, offline: props.offline };
      let start = 0;
      return PAGE_STATUS_ORDER.map((status) => {
        const count = counts[status];
        const fraction = total.value ? count / total.value : 0;
        const segment = {
          status,
          label: STATUS_LABEL[status] || status,
          count,
          percent: percentageOf(count, total.value),
          fraction,
          start,
        };
        start += fraction;
        return segment;
      });
    });

    // 数量为 0 的状态不画环段：0 长的圆在 dasharray 边界上会留下毛刺
    const visibleSegments = computed(() => segments.value.filter((segment) => segment.count > 0));
    const gap = computed(() => (visibleSegments.value.length > 1 ? SEGMENT_GAP : 0));

    const arcLength = (segment: { count: number; fraction: number }) => {
      if (!segment.count) return 0;
      // 小比例段至少留 1.5 个单位的弧，否则会被缝隙吃掉、看不见
      return Math.max(1.5, segment.fraction * DONUT_CIRCUMFERENCE - gap.value);
    };

    return () => (
      <PanelCard title="页面状态分布" desc="当前全部页面的发布状态" icon={PieChart}>
        {!props.loading && total.value === 0 ? (
          <div class={panelCenterClass}>
            <EmptyState description="暂无页面" hint="在页面管理里新建后这里会统计状态分布" />
          </div>
        ) : (
          <div class={cn(panelCenterClass, 'items-center')}>
            <div class={statusDonutWrapClass}>
              <svg class={statusDonutSvgClass} viewBox="0 0 100 100" role="img" aria-label="页面状态分布">
                {/* 底环：三段全部为 0 之外的空隙由它兜底，避免深色下出现透明缺口 */}
                <circle
                  cx="50"
                  cy="50"
                  r={DONUT_RADIUS}
                  fill="none"
                  stroke="var(--background-color-active)"
                  stroke-width="10"
                />
                {visibleSegments.value.map((segment) => (
                  <circle
                    key={segment.status}
                    cx="50"
                    cy="50"
                    r={DONUT_RADIUS}
                    fill="none"
                    stroke={PAGE_STATUS_COLOR[segment.status]}
                    stroke-width="10"
                    stroke-dasharray={`${arcLength(segment)} ${DONUT_CIRCUMFERENCE}`}
                    stroke-dashoffset={-segment.start * DONUT_CIRCUMFERENCE}
                    class={cn(
                      statusDonutSegmentClass,
                      hoveredStatus.value && hoveredStatus.value !== segment.status && 'opacity-25',
                    )}
                  />
                ))}
              </svg>
              <div class={statusDonutCenterClass}>
                <span class={statusDonutTotalClass}>{formatNumber(total.value)}</span>
                <span class={statusDonutLabelClass}>页面总数</span>
              </div>
            </div>

            <div class={statusLegendClass} onMouseleave={() => (hoveredStatus.value = null)}>
              {segments.value.map((segment) => (
                <div
                  key={segment.status}
                  class={cn(statusRowClass, segment.count === 0 && statusRowMutedClass)}
                  onMouseenter={() => (hoveredStatus.value = segment.status)}
                >
                  <span class={cn(statusDotClass, PAGE_STATUS_DOT[segment.status])} />
                  <span class={statusLabelClass}>{segment.label}</span>
                  <span class={statusCountClass}>{formatNumber(segment.count)}</span>
                  <span class={statusPercentClass}>{segment.percent}%</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </PanelCard>
    );
  },
});
