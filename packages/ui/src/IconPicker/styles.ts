import { css } from '@emotion/css';

export const rootClass = css({ width: '100%' });
/** 输入框左侧的当前图标预览：与文本同高，不抢输入区宽度 */
export const previewClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  color: 'var(--foreground-color-emphasis)',
});
export const pickerBtnClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '18px',
  height: '18px',
  padding: 0,
  border: 'none',
  borderRadius: '4px',
  background: 'transparent',
  color: 'var(--foreground-color-secondary)',
  cursor: 'pointer',
  transition: 'color .15s',
  '&:hover': { color: 'var(--primary-color)' },
  '&:disabled': { cursor: 'not-allowed', opacity: 0.5 },
});
export const panelClass = css({ display: 'flex', flexDirection: 'column', gap: '8px', width: '100%' });
export const searchClass = css({ width: '100%' });
export const gridClass = css({
  display: 'grid',
  gridTemplateColumns: 'repeat(6, 1fr)',
  gap: '2px',
  maxHeight: '252px',
  overflowY: 'auto',
  padding: '2px 0',
});
export const cellClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '100%',
  height: '40px',
  padding: 0,
  border: '1px solid transparent',
  borderRadius: '6px',
  background: 'transparent',
  color: 'var(--foreground-color-secondary)',
  cursor: 'pointer',
  transition: 'background-color .15s, color .15s, border-color .15s',
  '&:hover': { background: 'var(--background-color-hover)', color: 'var(--primary-color)' },
});
export const cellActiveClass = css({
  color: 'var(--primary-color)',
  borderColor: 'var(--primary-color)',
  background: 'color-mix(in srgb, var(--primary-color) 10%, transparent)',
});
export const emptyWrapClass = css({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: '2px',
  padding: '4px 0 8px',
});
export const emptyHintClass = css({ fontSize: '12px', lineHeight: 1.6, color: 'var(--foreground-color-secondary)' });
export const footerClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '8px',
  paddingTop: '6px',
  borderTop: '1px solid var(--border-color-light)',
});
export const countClass = css({ fontSize: '12px', color: 'var(--foreground-color-secondary)' });
