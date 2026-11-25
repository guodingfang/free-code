import { computed, defineComponent, PropType } from 'vue';
import type { GrowthOutcomes } from '@/api';
import { cn } from '@/utils/cn';
import { countChipClass, countChipValueClass } from '@/components/list';
import { panelCardClass, panelDescClass, panelHeaderClass, panelHeaderMainClass, panelTitleClass } from '../../styles';
import { barFillClass, barTrackClass, labelClass, rowClass, tinyClass, valueClass } from './text';

const OutcomeBreakdown = defineComponent({
  name: 'AiQualityOutcomeBreakdown',
  props: {
    outcomes: { type: Object as PropType<GrowthOutcomes>, required: true },
    failureCount: { type: Number, default: 0 },
  },
  setup(props) {
    const rows = computed(() => {
      const total = props.failureCount || 0;
      return [
        {
          key: 'timeout',
          label: '超时',
          count: props.outcomes.timeout,
          color: 'bg-warning',
          hint: '预算 / 性能问题，改提示词没用',
        },
        {
          key: 'empty',
          label: '空输出',
          count: props.outcomes.empty,
          color: 'bg-danger',
          hint: '模型返回空，通常重试可恢复',
        },
        {
          key: 'error',
          label: '上游异常',
          count: props.outcomes.error,
          color: 'bg-danger',
          hint: '服务端报错，需排查上游',
        },
        {
          key: 'cancelled',
          label: '用户取消',
          count: props.outcomes.cancelled,
          color: 'bg-foreground-disabled',
          hint: '用户主动中断，不代表质量',
        },
      ].map((row) => ({ ...row, ratio: total > 0 ? row.count / total : 0 }));
    });

    return () => (
      <section class={panelCardClass}>
        <header class={panelHeaderClass}>
          <div class={panelHeaderMainClass}>
            <div class="min-w-0">
              <h3 class={panelTitleClass}>失败构成</h3>
              <p class={panelDescClass}>共 {props.failureCount} 次失败；超时与上游异常不是改提示词能解决的</p>
            </div>
          </div>
          <span class={countChipClass}>
            失败 <span class={countChipValueClass}>{props.failureCount}</span> 次
          </span>
        </header>
        <div class="mt-3 flex flex-col gap-2">
          {props.failureCount === 0 ? (
            <p class={tinyClass}>窗口内没有失败的生成，全部完成。</p>
          ) : (
            rows.value.map((row) => (
              <div key={row.key} class={rowClass}>
                <span class={labelClass} title={row.hint}>
                  {row.label}
                </span>
                <span class={cn(barTrackClass, 'max-w-[220px]')}>
                  <span class={cn(barFillClass, row.color)} style={{ width: `${Math.max(row.ratio * 100, 2)}%` }} />
                </span>
                <span class={valueClass}>{row.count}</span>
              </div>
            ))
          )}
        </div>
      </section>
    );
  },
});

export default OutcomeBreakdown;
