import { computed, defineComponent, PropType } from 'vue';
import type { GrowthAttribution } from '@/api';
import { cn } from '@/utils/cn';
import { countChipClass, countChipValueClass } from '@/components/list';
import { panelCardClass, panelDescClass, panelHeaderClass, panelHeaderMainClass, panelTitleClass } from '../../styles';
import { barFillClass, barTrackClass, labelClass, tinyClass, valueClass } from './text';

const ATTRIBUTION_BUCKETS = [
  { key: 'structure', label: '结构不合规', owner: '改提示词 / 加固校验', to: 'evolve' },
  { key: 'contract', label: '契约声明错', owner: '修组件契约', to: 'evolve' },
  { key: 'requirement', label: '需求理解偏差', owner: '提变体 / 补用例', to: 'evolve' },
  { key: 'resource', label: '资源不可解析', owner: '资源维护方，不是模型的问题', to: '' },
  { key: 'timeout', label: '超时', owner: '预算 / 性能，改提示词没用', to: '' },
  { key: 'random', label: '空输出 / 上游异常 / 取消', owner: '重试 / 排查上游', to: '' },
];

const AttributionPanel = defineComponent({
  name: 'AiQualityAttributionPanel',
  props: {
    attribution: { type: Object as PropType<GrowthAttribution>, required: true },
    structureRate: { type: Number as PropType<number | null>, default: null },
    successCount: { type: Number, default: 0 },
    onJump: { type: Function as PropType<(tab: string) => void>, default: undefined },
  },
  setup(props) {
    const total = computed(() => props.attribution.attributed || 0);
    const rows = computed(() =>
      ATTRIBUTION_BUCKETS.map((bucket) => ({
        ...bucket,
        count: props.attribution.counts[bucket.key] ?? 0,
        ratio: total.value > 0 ? (props.attribution.counts[bucket.key] ?? 0) / total.value : 0,
      })).filter((row) => row.count > 0),
    );

    return () => (
      <section class={panelCardClass}>
        <header class={panelHeaderClass}>
          <div class={panelHeaderMainClass}>
            <div class="min-w-0">
              <h3 class={panelTitleClass}>问题归因</h3>
              <p class={panelDescClass}>
                有校验问题的 {total.value} 个样本（= 成功 {props.successCount} × 未通过结构校验比例），
                不是「生成失败」数
              </p>
            </div>
          </div>
          <span class={countChipClass}>
            问题样本 <span class={countChipValueClass}>{total.value}</span>
          </span>
        </header>
        {/*
          用固定列宽的网格而不是 flex：flex 下 `w-full` 的条形轨道与 `flex-1` 的标签争空间，
          每行轨道宽度会不一致；「去处理」只在部分行出现，又会把右侧计数挤到不同位置。
        */}
        <div class="mt-3 grid grid-cols-[minmax(0,1fr)_88px_20px_44px] items-center gap-x-2 gap-y-1.5">
          {total.value === 0 ? (
            <p class={cn(tinyClass, 'col-span-4')}>窗口内没有校验问题，全部样本结构合法。</p>
          ) : (
            rows.value.map((row) => (
              <>
                <span class={labelClass} title={row.owner}>
                  {row.label}
                </span>
                <span class={barTrackClass}>
                  <span
                    class={cn(
                      barFillClass,
                      row.key === 'timeout' || row.key === 'random' ? 'bg-warning' : 'bg-primary',
                    )}
                    style={{ width: `${Math.max(row.ratio * 100, 2)}%` }}
                  />
                </span>
                <span class={cn(valueClass, 'text-right')}>{row.count}</span>
                {row.to && props.onJump ? (
                  <button
                    type="button"
                    class="shrink-0 cursor-pointer border-0 bg-transparent p-0 text-right text-[11px] text-primary"
                    onClick={() => props.onJump?.(row.to)}
                  >
                    去处理
                  </button>
                ) : (
                  // 占位，保证没有「去处理」的行也停在同一列
                  <span />
                )}
              </>
            ))
          )}
        </div>
        <p class={cn(tinyClass, 'mt-2')}>资源 / 超时两类不是改提示词能解决的；改契约与提变体在「自成长」里。</p>
      </section>
    );
  },
});

export default AttributionPanel;
