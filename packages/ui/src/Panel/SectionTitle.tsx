import { defineComponent } from 'vue';
import { css } from '@emotion/css';

const sectionTitleClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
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
});

/**
 * 内联分组标题：主题色短标记 + 小号次要色文字。
 * 用于页面信息、设置等「卡片内分组」，与吸顶使用的 PanelTitle variant="section" 区分。
 */
export const SectionTitle = defineComponent({
  name: 'SectionTitle',
  props: {
    title: { type: String, default: '' },
  },
  setup(props, { slots }) {
    return () => <div class={sectionTitleClass}>{slots.default ? slots.default() : props.title}</div>;
  },
});
