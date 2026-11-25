import { defineComponent, PropType } from 'vue';

const groupClass = 'inline-flex items-center gap-0.5 rounded-lg border border-border-light bg-background-white p-0.5';

const itemClass =
  'h-6.5 cursor-pointer rounded-[6px] border-0 bg-transparent px-2.5 font-[inherit] text-[11.5px] tabular-nums transition-colors text-foreground-secondary hover:text-foreground';

const itemActiveClass = 'bg-primary/10 font-medium text-primary hover:text-primary';

export interface RangeOption {
  value: number;
  label: string;
}

/** A / B / D 三块共用的时间范围：统一 7 / 30 / 90，避免各页签口径不一致 */
export const RANGE_OPTIONS: RangeOption[] = [
  { value: 7, label: '近 7 天' },
  { value: 30, label: '近 30 天' },
  { value: 90, label: '近 90 天' },
];

export default defineComponent({
  name: 'AiQualityRangePicker',
  props: {
    modelValue: { type: Number, default: 7 },
    options: { type: Array as PropType<RangeOption[]>, default: () => RANGE_OPTIONS },
    disabled: { type: Boolean, default: false },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    return () => (
      <div class={groupClass} role="group" aria-label="时间范围">
        {props.options.map((option) => (
          <button
            type="button"
            key={option.value}
            // 选中态用 data 属性：同一属性上的两个 utility 由生成顺序决定胜负，不能直接叠
            data-active={props.modelValue === option.value}
            class={[itemClass, props.modelValue === option.value ? itemActiveClass : '']}
            disabled={props.disabled}
            onClick={() => emit('update:modelValue', option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    );
  },
});
