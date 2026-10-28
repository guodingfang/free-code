import { computed, defineComponent } from 'vue';
import { cn } from '@/utils/cn';
import EmptyState from '@/components/EmptyState';
import { STATUS_LABEL } from '@/views/pages/constants';
import PanelCard from './PanelCard';
import { PAGE_STATUS_COLOR, PAGE_STATUS_DOT, PAGE_STATUS_ORDER } from '../constants';
import { formatNumber, percentageOf } from '../utils';
import {
  panelCenterClass,
  statusRowClass,
  statusRowHeadClass,
  statusTrackClass,
  statusFillClass,
  statusLegendClass,
  statusTotalLabelClass,
  statusTotalRowClass,
  statusTotalValueClass,
} from '../styles';

/**
 * 页面状态分布。
 *
 * 三态（已发布 / 草稿 / 已下线）全部由页面列表接口按 `status` 过滤后取 `total` 得到，
 * 不用 stats 里那个和列表对不上的 `pageCount`。
 *
 * 每一态一行「数量 + 占比 + 进度条」，而不是环形图：实测量级很小（个位数页面），
 * 且常是「全是草稿」这种单态 —— 环形图会变成一整圈单色灰环，看着像加载中；
 * 分行的进度条即使单色也读得出是哪一态占了全部。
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

    const segments = computed(() => {
      const counts = { published: props.published, draft: props.draft, offline: props.offline };
      return PAGE_STATUS_ORDER.map((status) => {
        const count = counts[status];
        const percent = percentageOf(count, total.value);
        return {
          status,
          label: STATUS_LABEL[status] || status,
          count,
          percent,
          // 占比取整后可能归 0，但确实有数量：留一条极细的色块，别让这一行看着完全空
          barWidth: count > 0 ? Math.max(percent, 2) : 0,
        };
      });
    });

    return () => (
      <PanelCard title="页面状态分布" desc="已发布 / 草稿 / 已下线">
        {!props.loading && total.value === 0 ? (
          <div class={panelCenterClass}>
            <EmptyState description="暂无页面" hint="在页面管理里新建后这里会统计状态分布" />
          </div>
        ) : (
          <div class={panelCenterClass}>
            <div class={statusLegendClass}>
              {segments.value.map((segment) => (
                <div key={segment.status} class={statusRowClass}>
                  <div class={statusRowHeadClass}>
                    <span class={cn('size-2 shrink-0 rounded-full', PAGE_STATUS_DOT[segment.status])} />
                    <span class="min-w-0 flex-1 truncate text-foreground">{segment.label}</span>
                    <span class="w-8 text-right font-semibold tabular-nums text-foreground-emphasis">
                      {formatNumber(segment.count)}
                    </span>
                    <span class="w-9 text-right tabular-nums text-foreground-secondary">{segment.percent}%</span>
                  </div>
                  <div class={statusTrackClass}>
                    <div
                      class={statusFillClass}
                      style={{ width: `${segment.barWidth}%`, background: PAGE_STATUS_COLOR[segment.status] }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div class={statusTotalRowClass}>
              <span class={statusTotalLabelClass}>合计</span>
              <span class={statusTotalValueClass}>{formatNumber(total.value)} 个页面</span>
            </div>
          </div>
        )}
      </PanelCard>
    );
  },
});
