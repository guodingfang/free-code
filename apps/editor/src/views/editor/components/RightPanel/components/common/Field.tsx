import { defineComponent } from 'vue';
import { cn } from '@/utils/cn';

/**
 * 配置面板的字段外壳：默认上方 12px 次要色标签 + 控件 + 可选说明。
 *
 * 样式 / 属性面板的标量字段统一用 `inline`（标签左置、控件吃满剩余宽度，一个字段只占一行），
 * 默认这条「标签在上」的路径留给带单位选择框、多行控件这类需要整行宽度的字段。
 */
export const Field = defineComponent({
  name: 'PanelField',
  props: {
    label: { type: String, default: '' },
    /** 标签右侧的补充信息（如「继承页面」「可留空」） */
    note: { type: String, default: '' },
    /** 控件下方的一句说明 */
    hint: { type: String, default: '' },
    /** 标签左置、控件吃满剩余宽度，一个字段只占一行 */
    inline: { type: Boolean, default: false },
    /** inline 时的标签列宽（Tailwind 宽度类）：默认 64px，容得下面板里最长的 5 字标签 */
    labelWidth: { type: String, default: 'w-16' },
  },
  setup(props, { slots }) {
    return () => {
      if (props.inline) {
        return (
          <div class="min-w-0">
            <div class="flex items-center gap-2 min-w-0">
              <span
                class={cn(
                  'shrink-0 overflow-hidden text-[12px] leading-4 text-foreground-secondary text-ellipsis whitespace-nowrap',
                  props.labelWidth,
                )}
                title={props.note ? `${props.label} · ${props.note}` : props.label}
              >
                {props.label}
              </span>
              <div class="flex-1 min-w-0">{slots.default?.()}</div>
            </div>
            {props.hint ? (
              // 说明文字缩进到控件列（标签 64px + 间距 8px），与输入框左边缘对齐
              <span class="block pt-1 pl-18 text-[11px] leading-[1.5] text-foreground-disabled">{props.hint}</span>
            ) : null}
          </div>
        );
      }
      return (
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
    };
  },
});
