import { computed, defineComponent, PropType } from 'vue';
import { useECharts } from '@free-code/plugins/echarts';
import EmptyState from '@/components/EmptyState';
import type { Item } from '@/api';
import { chartOverlayClass } from '../styles';
import { cn } from '@/utils/cn';

/**
 * 自成长漏斗：只放**包含关系**的四段 —— 全部 → 生效中 → 已注入过 → 判定有效。
 *
 * 「已停用」不是漏斗的一段：它是分支出口（人工停用 / 忽略 / 效果回退），
 * 画进漏斗会让人读成「退到下一层」。它的数量单独写在底部说明里。
 */
export interface FunnelStage {
  key: string;
  label: string;
  /** 漏斗内嵌标签用短名：窄栏里全名会被裁掉 */
  short: string;
  value: number;
  hint: string;
}

export function buildFunnelStages(items: { pending: Item[]; active: Item[]; retired: Item[] }): FunnelStage[] {
  const all = [...items.pending, ...items.active, ...items.retired];
  return [
    { key: 'all', label: '全部条目', short: '全部', value: all.length, hint: '挖掘 + 评测 + 建议 + 人工' },
    {
      key: 'active',
      label: '生效中',
      short: '生效',
      value: items.active.length,
      hint: '会进入后续生成的注入上下文',
    },
    {
      key: 'injected',
      label: '生效且已注入',
      short: '已注入',
      value: items.active.filter((item) => item.injectionCount > 0).length,
      hint: '生效项里真的被某次生成读过的条数（生效的子集）',
    },
    {
      key: 'effective',
      label: '判定有效',
      short: '有效',
      value: items.active.filter((item) => item.verdict === 'effective').length,
      hint: '注入组比对照组错误率更低',
    },
  ];
}

/** 占上一段的比例：一眼看出「卡在哪一层」 */
function stepRatioText(stages: FunnelStage[], index: number): string {
  if (index === 0) return '漏斗入口';
  const previous = stages[index - 1]?.value ?? 0;
  if (!previous) return '上一段为 0';
  return `占上一段 ${Math.round(((stages[index]?.value ?? 0) / previous) * 1000) / 10}%`;
}

export default defineComponent({
  name: 'AiQualityItemsFunnel',
  props: {
    pending: { type: Array as PropType<Item[]>, default: () => [] },
    active: { type: Array as PropType<Item[]>, default: () => [] },
    retired: { type: Array as PropType<Item[]>, default: () => [] },
    loading: { type: Boolean, default: false },
  },
  setup(props) {
    const stages = computed(() => buildFunnelStages(props));
    const total = computed(() => stages.value[0]?.value ?? 0);
    const drawable = computed(() => total.value > 0);

    /** 0 值段不画：漏斗的 minSize 会把 0 撑出一块假面积，数字由右侧清单照样列出 */
    const drawn = computed(() => stages.value.filter((stage) => stage.value > 0));

    const { containerRef } = useECharts(() => {
      const list = drawn.value;
      return {
        tooltip: {
          // 图表容器在窄栏/滚动区里，默认的容器内浮层会被裁掉
          appendToBody: true,
          trigger: 'item',
          formatter: (params: any) => {
            const entry = list[params.dataIndex];
            if (!entry) return '';
            const share = total.value ? Math.round((entry.value / total.value) * 1000) / 10 : 0;
            return `${entry.label}<br/><b>${entry.value}</b> 条 · 占全部 ${share}%`;
          },
        },
        series: [
          {
            type: 'funnel',
            sort: 'none',
            funnelAlign: 'center',
            gap: 3,
            left: 0,
            right: 0,
            top: 0,
            bottom: 0,
            // 底部收敛到 0：漏斗的语义就是「逐层收窄到尖」，留 minSize 会画成一段平底
            minSize: '0%',
            maxSize: '100%',
            label: {
              show: true,
              position: 'inside',
              color: 'var(--primary-color-foreground, #ffffff)',
              fontSize: 10.5,
              formatter: (params: any) => `${params.name} ${params.value}`,
            },
            labelLine: { show: false },
            itemStyle: { borderWidth: 0, color: 'var(--primary-color)' },
            data: list.map((stage, index) => ({
              name: stage.short,
              value: stage.value,
              // 收窄到尖的那一段放不下「名字 + 数字」：只留名字，数字由下方清单给
              label: {
                show: true,
                formatter: (params: any) =>
                  index === list.length - 1 && list.length > 1 ? params.name : `${params.name} ${params.value}`,
              },
              // 同色阶梯：靠透明度分档，才读得出「逐层收窄」而不是四类并列
              itemStyle: { opacity: 1 - index * 0.16 },
            })),
          },
        ],
      };
    });

    return () => (
      <section class="flex flex-col gap-2">
        <div class="flex items-baseline gap-2">
          <span class="text-[12px] font-semibold leading-5 text-foreground-emphasis">自成长漏斗</span>
          <span class="flex-1" />
          <span class="text-[10px] leading-4 text-foreground-disabled">含包含关系</span>
        </div>

        <div class="relative h-[132px] w-full">
          <div ref={containerRef} class="size-full" />
          {drawable.value || props.loading ? null : (
            <div class={chartOverlayClass}>
              <EmptyState description="还没有自成长条目" />
            </div>
          )}
        </div>

        <div class="flex flex-col gap-1">
          {stages.value.map((stage, index) => (
            <div key={stage.key} class="flex items-baseline gap-1.5 text-[11px] leading-4">
              <span class="size-1.5 shrink-0 rounded-[2px] bg-primary" style={{ opacity: 1 - index * 0.16 }} />
              <span class="text-foreground-secondary">{stage.label}</span>
              <span
                class={cn(
                  'font-semibold tabular-nums',
                  stage.value === 0 ? 'text-foreground-disabled' : 'text-foreground-emphasis',
                )}
              >
                {stage.value}
              </span>
              <span class="flex-1" />
              <span class="shrink-0 text-[10px] text-foreground-disabled">{stepRatioText(stages.value, index)}</span>
            </div>
          ))}
        </div>

        <p class="m-0 border-t border-border-light pt-2 text-[10px] leading-4 text-foreground-disabled">
          已停用 {props.retired.length} 条是分支出口（人工停用 / 忽略 / 效果回退），不计入漏斗；0
          值的段不画，避免面积说谎。
        </p>
      </section>
    );
  },
});
