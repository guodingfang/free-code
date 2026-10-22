import { defineComponent } from 'vue';
import { cn } from '@/utils/cn';

/**
 * 配置面板的字段外壳：上方 12px 次要色标签 + 控件 + 可选说明。
 *
 * 与 ElFormItem 相比：
 * - 标签固定在上方，控件能吃满整行宽度（右栏只有 ~17% 窗口宽，左侧标签会把控件挤窄）；
 * - 同一行的控件可以并排放进 grid，定位/溢出、字重/对齐这类组属性的选择器不用各占一行
 *   （带单位选择框的 InputUnit 仍独占一行——单位框自身占 72px，并排后输入区只剩几十像素）；
 * - 没有被 Element Plus 的 18px 默认外距和自动标签宽度牵着走。
 */
export const Field = defineComponent({
  name: 'PanelField',
  props: {
    label: { type: String, default: '' },
    /** 标签右侧的补充信息（如「继承页面」「可留空」） */
    note: { type: String, default: '' },
    /** 控件下方的一句说明 */
    hint: { type: String, default: '' },
  },
  setup(props, { slots }) {
    return () => (
      <div class={cn('flex flex-col min-w-0', props.label ? 'gap-1.5' : 'gap-0')}>
        {props.label ? (
          <div class="flex items-center justify-between gap-2 min-w-0">
            <span class="overflow-hidden text-[12px] leading-4 text-foreground-secondary text-ellipsis whitespace-nowrap">
              {props.label}
            </span>
            {props.note ? (
              <span class="shrink-0 text-[10.5px] leading-4 text-foreground-disabled">{props.note}</span>
            ) : null}
          </div>
        ) : null}
        {slots.default?.()}
        {props.hint ? <span class="text-[11px] leading-[1.5] text-foreground-disabled">{props.hint}</span> : null}
      </div>
    );
  },
});
