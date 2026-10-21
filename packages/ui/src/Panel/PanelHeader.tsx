import { defineComponent } from 'vue';
import { css } from '@emotion/css';

const headerClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '8px',
  flexShrink: 0,
  height: '42px',
  padding: '0 8px 0 12px',
  borderBottom: '1px solid var(--border-color-light)',
  background: 'var(--background-color)',
});

const mainClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  minWidth: 0,
});

const titleClass = css({
  minWidth: 0,
  overflow: 'hidden',
  fontSize: '13px',
  fontWeight: 600,
  lineHeight: '18px',
  letterSpacing: '.01em',
  color: 'var(--foreground-color-emphasis)',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});

const metaClass = css({
  flexShrink: 0,
  fontSize: '11px',
  lineHeight: '16px',
  color: 'var(--foreground-color-secondary)',
});

const extraClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '4px',
  flexShrink: 0,
});

/**
 * 面板头：左侧标题（可用默认插槽替换）+ 可选 meta，右侧 extra 操作区。
 * 编辑器左栏、右侧面板与后台面板共用同一套排版。
 */
export const PanelHeader = defineComponent({
  name: 'PanelHeader',
  props: {
    title: { type: String, default: '' },
    meta: { type: String, default: '' },
  },
  setup(props, { slots }) {
    return () => (
      <div class={headerClass}>
        <div class={mainClass}>
          {slots.default ? slots.default() : <span class={titleClass}>{props.title}</span>}
          {props.meta ? <span class={metaClass}>{props.meta}</span> : null}
        </div>
        {slots.extra ? <div class={extraClass}>{slots.extra()}</div> : null}
      </div>
    );
  },
});
