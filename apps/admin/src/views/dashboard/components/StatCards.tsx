import { computed, defineComponent } from 'vue';
import type { PropType } from 'vue';
import { useRouter } from 'vue-router';
import { cn } from '@/utils/cn';
import ChevronRight from '~icons/lucide/chevron-right';
import TrendingUp from '~icons/lucide/trending-up';
import TrendingDown from '~icons/lucide/trending-down';
import { STAT_CARDS, type StatCardDef, type StatKey } from '../constants';
import { formatNumber, percentageOf } from '../utils';
import {
  statCardClass,
  statCardInteractiveClass,
  statChipClass,
  statChipMotionClass,
  statGoClass,
  statHintClass,
  statHintMutedClass,
  statLabelClass,
  statValueClass,
} from '../styles';

/**
 * 六张指标卡。
 *
 * 副标题只在**确实有数据**时出现（草稿/下线拆分、发布率、昨日环比），
 * 没数据时留空但不塌陷 —— 六张卡的数字基线保持一致。
 * 有对应页面的指标（页面 / 模板 / 用户）整卡可点，跳过去继续操作；访问量没有落点，保持只读。
 */
export default defineComponent({
  name: 'DashboardStatCards',
  props: {
    /** 六项指标的取值，页面类数字由列表接口推导，其余来自 stats */
    values: { type: Object as PropType<Record<StatKey, number>>, required: true },
    /** 草稿 / 已下线数量：页面列表按 status 过滤取 total 得到 */
    draftCount: { type: Number, default: 0 },
    offlineCount: { type: Number, default: 0 },
    /** 今日访问较昨日环比（%），null = 口径对不上或没有昨日数据 */
    todayDelta: { type: Number as PropType<number | null>, default: null },
  },
  setup(props) {
    const router = useRouter();
    const publishedRate = computed(() => percentageOf(props.values.publishedCount, props.values.pageCount));

    const renderHint = (key: StatKey) => {
      if (key === 'pageCount' && (props.draftCount > 0 || props.offlineCount > 0)) {
        return (
          <span class={cn(statHintClass, statHintMutedClass)}>
            草稿 {props.draftCount} · 已下线 {props.offlineCount}
          </span>
        );
      }
      if (key === 'publishedCount' && props.values.pageCount > 0) {
        return <span class={cn(statHintClass, statHintMutedClass)}>发布率 {publishedRate.value}%</span>;
      }
      if (key === 'todayVisits' && props.todayDelta !== null) {
        const delta = props.todayDelta;
        if (delta === 0) return <span class={cn(statHintClass, statHintMutedClass)}>较昨日持平</span>;
        const rising = delta > 0;
        const Icon = rising ? TrendingUp : TrendingDown;
        return (
          <span class={cn(statHintClass, rising ? 'text-success' : 'text-danger')}>
            <Icon class="size-3" />
            较昨日 {rising ? '+' : ''}
            {delta}%
          </span>
        );
      }
      return <span class={statHintClass} />;
    };

    const renderBody = (card: StatCardDef) => {
      const Icon = card.icon;
      return (
        <>
          <div class="flex items-center gap-2.5">
            <span
              class={cn(
                statChipClass,
                card.to && statChipMotionClass,
                card.tone === 'success' ? 'bg-success/12 text-success' : 'bg-primary/12 text-primary',
              )}
            >
              <Icon />
            </span>
            <span class={statLabelClass}>{card.label}</span>
            {card.to ? (
              <span class={statGoClass}>
                <ChevronRight class="size-3.5" />
              </span>
            ) : null}
          </div>
          <div class={statValueClass}>{formatNumber(props.values[card.key])}</div>
          {renderHint(card.key)}
        </>
      );
    };

    return () => (
      <div class="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        {STAT_CARDS.map((card) =>
          card.to ? (
            <button
              key={card.key}
              type="button"
              class={cn(statCardClass, statCardInteractiveClass)}
              onClick={() => router.push(card.to!)}
            >
              {renderBody(card)}
            </button>
          ) : (
            <div key={card.key} class={statCardClass}>
              {renderBody(card)}
            </div>
          ),
        )}
      </div>
    );
  },
});
