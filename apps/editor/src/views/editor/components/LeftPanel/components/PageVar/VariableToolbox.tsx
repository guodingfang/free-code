import { computed, defineComponent, ref } from 'vue';
import type { PropType } from 'vue';
import { ElPopover } from 'element-plus';
import { Button } from '@free-code/ui';
import { Wand2 } from '@free-code/icons';

/**
 * 日期片段工具箱：选片段 + 设约束 → 生成表达式文本插到默认值光标处。
 *
 * 插入的是**表达式原文**（`{{ date.range(-7, 0) }}`），
 * 求值发生在变量写入运行时值的那一刻（见 `@free-code/store` 的 variableDefaults），
 * 所以约束能随日期变化生效，而不是被冻结成某一段具体日期。
 *
 * 这里只管「数据的默认值」：输出格式（valueFormat）与区间规则（跨年 / 跨月 / 最长天数）
 * 都属于日期组件，在它自己的属性面板里配，工具箱不再重复一份。
 *
 * 布局刻意做窄：浮层一旦超过约 300px 宽 / 400px 高，就会盖住弹框里的备注与按钮。
 */

const groupLabelClass = 'text-[11px] leading-4 font-medium text-foreground-emphasis';

const chipClass =
  'flex h-7 min-w-0 items-center justify-center truncate rounded-md border border-border-light bg-background px-2 text-[11px] text-foreground transition-colors hover:border-primary/50 hover:bg-primary/5 hover:text-primary';
const chipActiveClass = 'border-primary/50 bg-primary/5 text-primary';
const rowClass = 'flex items-center gap-2';
const previewClass =
  'block w-full max-w-full truncate rounded bg-background-subtle px-1.5 py-1 font-mono text-[11px] leading-4 text-foreground-secondary';

export default defineComponent({
  name: 'VariableDateToolbox',
  props: {
    disabled: { type: Boolean, default: false },
    /** text = 独立文字按钮（字符串输入框旁）；icon = 编辑器工具条里的悬浮图标按钮 */
    variant: { type: String as PropType<'text' | 'icon'>, default: 'text' },
    onInsert: { type: Function as PropType<(text: string) => void>, required: true },
  },
  setup(props) {
    const visible = ref(false);
    /** 当前高亮的片段：鼠标悬停即切换，底部实时显示要插入的表达式 */
    const activePreset = ref('last7');

    // 输出格式与区间规则都由日期组件的属性面板决定（valueFormat / 区间规则），这里只插入纯表达式

    /**
     * 片段分两类，形状不能混：
     * - 区间：求值结果是一个数组，**整段替换**字段值（`"targetDate": "{{ date.range(...) }}"`）；
     * - 单日：求值结果是单个日期串，用于数组元素或单个字段。
     * 把区间片段放进 `[ ... ]` 会得到嵌套数组，所以分组和提示必须显式。
     */
    const rangePresets = computed(() => [
      { key: 'last7', label: '近 7 天', expr: '{{ date.range(-7, 0) }}' },
      { key: 'last30', label: '近 30 天', expr: '{{ date.range(-30, 0) }}' },
      { key: 'month', label: '本月', expr: '{{ date.monthRange(0) }}' },
      { key: 'lastMonth', label: '上月', expr: '{{ date.monthRange(-1) }}' },
      { key: 'yearToDate', label: '年初至今', expr: '{{ date.yearToDate() }}' },
    ]);

    const dayPresets = computed(() => [
      { key: 'today', label: '今天', expr: '{{ date.today() }}' },
      { key: 'yesterday', label: '昨天', expr: '{{ date.offset(-1) }}' },
      { key: 'day7', label: 'd-7', expr: '{{ date.offset(-7) }}' },
      { key: 'monthStart', label: '月初', expr: '{{ date.startOfMonth() }}' },
      { key: 'yearStart', label: '年初', expr: '{{ date.startOfYear() }}' },
    ]);

    const allPresets = computed(() => [...rangePresets.value, ...dayPresets.value]);

    const previewText = computed(
      () => allPresets.value.find((preset) => preset.key === activePreset.value)?.expr ?? rangePresets.value[0].expr,
    );

    const renderChip = (preset: { key: string; label: string; expr: string }) => (
      <button
        key={preset.key}
        type="button"
        title={preset.expr}
        class={[chipClass, activePreset.value === preset.key ? chipActiveClass : ''].join(' ')}
        onMouseenter={() => (activePreset.value = preset.key)}
        onFocus={() => (activePreset.value = preset.key)}
        onClick={() => insert(preset.expr)}
      >
        {preset.label}
      </button>
    );

    const insert = (text: string) => {
      if (props.disabled) return;
      props.onInsert(text);
      visible.value = false;
    };

    return () => (
      <ElPopover
        trigger="click"
        placement="bottom-end"
        width={272}
        visible={visible.value}
        onUpdate:visible={(value: boolean) => (visible.value = value)}
        disabled={props.disabled}
        popperClass="date-toolbox-popper"
        v-slots={{
          reference: () =>
            props.variant === 'icon' ? (
              <button
                type="button"
                class="inline-flex size-6 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-foreground-secondary transition-colors hover:bg-background-subtle hover:text-primary disabled:cursor-not-allowed disabled:opacity-60"
                title="日期工具箱"
                aria-label="日期工具箱"
                disabled={props.disabled}
              >
                <Wand2 class="size-3.5" />
              </button>
            ) : (
              <Button size="small" text icon={Wand2} disabled={props.disabled}>
                日期工具箱
              </Button>
            ),
          default: () => (
            <div class="flex w-full min-w-0 flex-col gap-2 overflow-hidden">
              <div class="flex min-w-0 flex-col gap-1">
                <span class={groupLabelClass}>区间（求值为数组，整段替换字段值）</span>
                <div class="grid grid-cols-3 gap-1">{rangePresets.value.map((preset) => renderChip(preset))}</div>

                <span class={groupLabelClass}>单日（求值为单个日期，放进数组或单个字段）</span>
                <div class="grid grid-cols-3 gap-1">{dayPresets.value.map((preset) => renderChip(preset))}</div>

                <span class={previewClass} title={previewText.value}>
                  {previewText.value}
                </span>
              </div>

              <span class="text-[11px] leading-4 text-foreground-secondary">
                悬停看表达式，点击插入到光标处。区间片段不要塞进 [ ] 里；格式与跨年 / 跨月 /
                最长天数在日期组件的属性面板配。
              </span>
            </div>
          ),
        }}
      />
    );
  },
});
