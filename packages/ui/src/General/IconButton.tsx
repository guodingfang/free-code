import { computed, defineComponent, PropType } from 'vue';
import { ElTooltip } from 'element-plus';
import { css } from '@emotion/css';

const wrapClass = css({
  display: 'inline-flex',
  flexShrink: 0,
});

// 基础样式在 setup 里现算且晚于这里插入，Emotion 同权重按插入顺序覆盖，会压回 bg/color；
// 用 `&&` 抬到 (0,2,0)，不依赖样式注入顺序。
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

// 传 tip 时包 tooltip，触发层用外层 span：disabled 的 button 在 Chrome 不派发 mouseenter。
export const IconButton = defineComponent({
  name: 'IconButton',
  props: {
    tip: { type: String, default: '' },
    /** 缺省回落到 tip */
    label: { type: String, default: '' },
    size: { type: Number, default: 28 },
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
    const buttonClass = computed(() =>
      css({
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        width: `${props.size}px`,
        height: `${props.size}px`,
        padding: 0,
        border: 'none',
        borderRadius: '6px',
        background: 'transparent',
        fontFamily: 'inherit',
        color: 'var(--foreground-color-secondary)',
        cursor: 'pointer',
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
          outlineOffset: '2px',
        },
        '&:disabled': {
          background: 'transparent',
          color: 'var(--foreground-color-disabled)',
          cursor: 'not-allowed',
        },
      }),
    );

    return () => {
      const button = (
        <button
          type="button"
          class={[buttonClass.value, props.active ? activeClass : ''].join(' ')}
          aria-label={props.label || props.tip || undefined}
          aria-pressed={props.active ? 'true' : undefined}
          disabled={props.disabled}
          onClick={(event: MouseEvent) => emit('click', event)}
        >
          {slots.default?.()}
        </button>
      );

      return props.tip ? (
        <ElTooltip content={props.tip} placement={props.placement} showAfter={props.showAfter}>
          <span class={wrapClass}>{button}</span>
        </ElTooltip>
      ) : (
        button
      );
    };
  },
});
