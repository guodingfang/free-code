import { css } from '@emotion/css';

export const rootCss = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '8px',
});

export const captionRowCss = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  flexWrap: 'wrap',
  minHeight: '20px',
});
export const captionCss = css({ fontSize: '13px', fontWeight: 600, color: 'var(--el-text-color-primary)' });
export const countCss = css({
  fontSize: '11px',
  lineHeight: '18px',
  borderRadius: '8px',
  padding: '0 7px',
  color: 'var(--el-text-color-regular)',
  background: 'var(--el-fill-color)',
});
export const readonlyTagCss = css({
  fontSize: '11px',
  lineHeight: '18px',
  borderRadius: '3px',
  padding: '0 6px',
  color: 'var(--el-text-color-secondary)',
  background: 'var(--el-fill-color)',
});
export const captionHintCss = css({
  marginLeft: 'auto',
  fontSize: '12px',
  color: 'var(--el-text-color-placeholder)',
  lineHeight: 1.5,
});

export const sectionCss = css({
  border: '1px solid var(--el-border-color-lighter)',
  borderRadius: '10px',
  overflow: 'hidden',
  background: 'var(--el-bg-color)',
});
export const sectionHeadCss = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  minHeight: '38px',
  padding: '0 14px',
  background: 'var(--background-color-subtle)',
  borderBottom: '1px solid var(--border-color-light)',
});
export const dotCss = css({ width: '6px', height: '6px', borderRadius: '50%', flexShrink: 0 });
export const sectionTitleCss = css({ fontSize: '13px', fontWeight: 600, color: 'var(--el-text-color-primary)' });
export const headHintCss = css({
  marginLeft: 'auto',
  fontSize: '12px',
  color: 'var(--el-text-color-secondary)',
  lineHeight: 1.5,
});

export const rowCss = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  padding: '7px 14px',
  minHeight: '42px',
  transition: 'background-color .15s',
  '& + &': { borderTop: '1px solid var(--el-border-color-lighter)' },
  '&:hover': { background: 'var(--background-color-hover)' },
  '&:hover .fc-rule-actions': { opacity: 1 },
});
export const chipCss = css({
  flexShrink: 0,
  fontSize: '11px',
  lineHeight: '18px',
  borderRadius: '3px',
  padding: '0 6px',
  whiteSpace: 'nowrap',
});
export const chipBeforeCss = css({
  color: 'var(--warning-color)',
  background: 'color-mix(in srgb, var(--warning-color) 14%, transparent)',
});
export const chipAfterCss = css({
  color: 'var(--success-color)',
  background: 'color-mix(in srgb, var(--success-color) 14%, transparent)',
});
export const summaryCss = css({
  flex: '1 1 auto',
  minWidth: 0,
  padding: 0,
  border: 'none',
  background: 'transparent',
  textAlign: 'left',
  fontFamily: "'JetBrains Mono', Consolas, Menlo, monospace",
  fontSize: '12px',
  color: 'var(--el-text-color-regular)',
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  cursor: 'pointer',
  transition: 'color .15s',
  '&:hover': { color: 'var(--primary-color)' },
  '&:focus-visible': { outline: '2px solid var(--border-color-focus)', outlineOffset: '2px', borderRadius: '3px' },
});
export const disabledCss = css({ opacity: 0.55, fontStyle: 'italic' });
export const condCss = css({
  flexShrink: 0,
  fontSize: '10px',
  lineHeight: '16px',
  borderRadius: '3px',
  padding: '0 4px',
  color: 'var(--warning-color)',
  background: 'color-mix(in srgb, var(--warning-color) 16%, transparent)',
  cursor: 'help',
});
/** 分环境取值徽标（哪些环境单独覆盖了值） */
export const envCss = css({
  flexShrink: 0,
  fontSize: '10px',
  lineHeight: '16px',
  borderRadius: '3px',
  padding: '0 4px',
  color: 'var(--info-color)',
  background: 'color-mix(in srgb, var(--info-color) 16%, transparent)',
  cursor: 'help',
});
export const actionsCss = css({
  display: 'flex',
  alignItems: 'center',
  flexShrink: 0,
  opacity: 0.65,
  transition: 'opacity .15s',
});
export const opBtnCss = css({ padding: '0 3px', margin: '0' });
export const emptyCss = css({
  padding: '18px 14px',
  fontSize: '12px',
  color: 'var(--el-text-color-placeholder)',
  textAlign: 'center',
});
export const addRowCss = css({ padding: '6px 10px 8px', borderTop: '1px solid var(--border-color-light)' });
