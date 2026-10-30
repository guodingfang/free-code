import { defineComponent } from 'vue';
import { css } from '@emotion/css';

const toolbarClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  flexShrink: 0,
  minHeight: '42px',
  padding: '6px 12px',
  borderBottom: '1px solid var(--border-color-light)',
});

const dividerClass = css({
  flexShrink: 0,
  width: '1px',
  height: '16px',
  margin: '0 2px',
  background: 'var(--border-color-light)',
});

export const PanelToolbar = defineComponent({
  name: 'PanelToolbar',
  setup(_, { slots }) {
    return () => <div class={toolbarClass}>{slots.default?.()}</div>;
  },
});

export const PanelDivider = () => <span class={dividerClass} />;
