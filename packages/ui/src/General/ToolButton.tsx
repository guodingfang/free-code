import { computed, defineComponent, PropType } from 'vue';
import { ElTooltip } from 'element-plus';
import { css } from '@emotion/css';

const wrapClass = css({
  display: 'inline-flex',
  flexShrink: 0,
});

/**
 * 激活态。基础样式在 setup 里用 `css()` 现算（每个实例尺寸/状态不同），
 * Emotion 按插入顺序排布同权重规则——基础样式晚于这里插入，会把 bg/color 压回去。
 * 用 `&&` 抬到 (0,2,0)，不依赖样式注入顺序。
 */
const activeClass = css({
  '&&': {
    background: 'color-mix(in srgb, var(--primary-color) 12%, transparent)',
    color: 'var(--primary-color)',
    '&:hover': {
      background: 'color-mix(in srgb, var(--primary-color) 18%, transparent)',
      color: 'var(--primary-color)',
    },
  },
});

/**
 * 图标 + 文案的工具按钮（编辑器工具栏、面板操作行）。
 * 与 IconButton 同一套三态，只是显式带文字。
 */
export const ToolButton = defineComponent({
  name: 'ToolButton',
  props: {
    /** 可见文案 */
    label: { type: String, default: '' },
    /** tooltip 文案；不传则用 label */
    tip: { type: String, default: '' },
    active: { type: Boolean, default: false },
    disabled: { type: Boolean, default: false },
    placement: {
      type: String as PropType<'top' | 'bottom' | 'left' | 'right'>,
      default: 'bottom',
    },
    showAfter: { type: Number, default: 300 },
  },
  emits: ['click'],
  setup(props, { slots, emit }) {
    const buttonClass = css({
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '5px',
      flexShrink: 0,
      height: '28px',
      padding: '0 8px',
      border: 'none',
      borderRadius: '6px',
      background: 'transparent',
      fontFamily: 'inherit',
      fontSize: '12px',
      lineHeight: '16px',
      color: 'var(--foreground-color-secondary)',
      cursor: 'pointer',
      whiteSpace: 'nowrap',
      transition: 'background-color .15s, color .15s',
      '&:hover': {
        background: 'var(--background-color-hover)',
        color: 'var(--foreground-color)',
      },
      '&:active': {
        background: 'var(--background-color-active)',
      },
      '&:focus-visible': {
        outline: '2px solid var(--el-color-primary-light-5)',
        outlineOffset: '1px',
      },
      '&:disabled': {
        background: 'transparent',
        color: 'var(--foreground-color-disabled)',
        cursor: 'not-allowed',
      },
    });

    const tip = computed(() => props.tip || props.label);

    return () => {
      const button = (
        <button
          type="button"
          class={[buttonClass, props.active ? activeClass : ''].join(' ')}
          aria-label={tip.value || undefined}
          aria-pressed={props.active ? 'true' : undefined}
          disabled={props.disabled}
          onClick={(event: MouseEvent) => emit('click', event)}
        >
          {slots.default?.()}
          {props.label ? <span>{props.label}</span> : null}
        </button>
      );

      return tip.value ? (
        <ElTooltip content={tip.value} placement={props.placement} showAfter={props.showAfter}>
          <span class={wrapClass}>{button}</span>
        </ElTooltip>
      ) : (
        button
      );
    };
  },
});
