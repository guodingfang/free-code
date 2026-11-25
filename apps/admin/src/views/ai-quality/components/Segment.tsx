import { defineComponent, PropType } from 'vue';
import { cn } from '@/utils/cn';

export interface SegmentItem {
  label: string;
  value: string;
  badge?: number | string;
}

/**
 * 页签内的分段切换。
 *
 * 用于「合并进来的旧页签」：它们各自是完整的 ListPanel，
 * 直接纵向堆叠会有两三个表格面板叠在一起；用分段一次只显示一个，改动最小。
 *
 * 视觉上做成一个凹陷轨道 + 浮起药丸：只靠文字变蓝看不出「这里可点」。
 */
export default defineComponent({
  name: 'AiQualitySegment',
  props: {
    modelValue: { type: String, required: true },
    items: { type: Array as PropType<SegmentItem[]>, default: () => [] },
    /** 放进面板标题栏时用：不再自带分隔线与左右留白 */
    inline: { type: Boolean, default: false },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    return () => (
      <div
        class={
          props.inline ? 'flex items-center' : 'flex shrink-0 items-center gap-2 border-b border-border-light px-5 py-2'
        }
      >
        <div class="inline-flex items-center gap-0.5 rounded-lg bg-background-subtle p-0.5">
          {props.items.map((item) => {
            const active = props.modelValue === item.value;
            return (
              <button
                key={item.value}
                type="button"
                // 选中态走 data 变体：同属性 utility 的胜负由生成顺序决定，不能只叠 class
                data-active={active}
                class={cn(
                  'inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-[7px] border-0 bg-transparent px-3 py-1 font-[inherit] text-[12px] leading-5',
                  'text-foreground-secondary transition-colors hover:text-foreground',
                  'data-[active=true]:bg-background-white data-[active=true]:font-medium data-[active=true]:text-primary',
                  'data-[active=true]:shadow-[0_1px_2px_rgba(0,0,0,0.08)]',
                )}
                onClick={() => emit('update:modelValue', item.value)}
              >
                {item.label}
                {item.badge ? (
                  <span
                    class={cn(
                      'rounded-full px-1.5 text-[10px] leading-4 tabular-nums',
                      active ? 'bg-primary/10 text-primary' : 'bg-background-active text-foreground-secondary',
                    )}
                  >
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>
    );
  },
});
