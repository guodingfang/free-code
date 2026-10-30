import { defineComponent, PropType } from 'vue';
import { css } from '@emotion/css';

const defaultClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '10px',
  '.left-line': {
    height: '18px',
    width: '3px',
    backgroundColor: 'var(--foreground-color-active)',
  },
  '.panel-title-text': {
    fontWeight: 600,
    color: 'var(--foreground-color-active)',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
});

const sectionClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  height: '34px',
  margin: '4px 0 8px',
  padding: '0 16px',
  borderTop: '1px solid var(--border-color-light)',
  background: 'var(--background-color)',
  fontSize: '12px',
  fontWeight: 600,
  lineHeight: '16px',
  letterSpacing: '.02em',
  color: 'var(--foreground-color-secondary)',
  '&::before': {
    content: '""',
    flexShrink: 0,
    width: '3px',
    height: '12px',
    borderRadius: '2px',
    background: 'var(--primary-color)',
  },
  '&:first-child': {
    marginTop: 0,
    borderTop: 'none',
  },
});

const stickyClass = css({
  position: 'sticky',
  top: 0,
  // ElScrollbar 滚动条是 z-index:1 的覆盖层；标题保持 1 才能按 DOM 顺序被压在下面，压到 2 会挡住滑块。
  zIndex: 1,
});

export const PanelTitle = defineComponent({
  name: 'PanelTitle',
  props: {
    title: { type: String, default: '' },
    variant: { type: String as PropType<'default' | 'section'>, default: 'default' },
    sticky: { type: Boolean, default: false },
  },
  setup(props, { slots }) {
    return () =>
      props.variant === 'section' ? (
        <div class={[sectionClass, props.sticky ? stickyClass : ''].join(' ')}>
          {slots.default ? slots.default() : props.title}
        </div>
      ) : (
        <div class={defaultClass}>
          <div class="left-line"></div>
          <div class="panel-title-text">{slots.default ? slots.default() : props.title}</div>
        </div>
      );
  },
});
