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

/** 配置面板的分组标题：小号次要色 + 左侧主题色标记 */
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
  // ElScrollbar 的滚动条是覆盖在内容上的绝对定位条（z-index: 1，且在 wrap 之后），
  // 标题压到 2 会盖住滑块、拖不动；保持 1 让滚动条按 DOM 顺序压在标题上面。
  zIndex: 1,
});

/**
 * 面板标题。
 * - default：左侧强调竖线 + 强调色标题（后台卡片头）
 * - section：小号次要色 + 主题色短标记，可吸顶（编辑器配置面板分组）
 */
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
