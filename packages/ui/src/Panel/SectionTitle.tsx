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

export const SectionTitle = defineComponent({
  name: 'SectionTitle',
  props: {
    title: { type: String, default: '' },
  },
  setup(props, { slots }) {
    return () => <div class={sectionTitleClass}>{slots.default ? slots.default() : props.title}</div>;
  },
});
