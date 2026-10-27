import { css } from '@emotion/css';

export const bar = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  padding: '9px 14px',
  flex: '0 0 auto',
  borderBottom: '1px solid var(--border-color-light)',
  background: 'var(--background-color-white)',
});
export const spacer = css({ flex: '1' });

/** 分段控件：图标按钮紧凑成组，比一排独立小按钮更整 */
export const group = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '2px',
  padding: '2px',
  borderRadius: '8px',
  border: '1px solid var(--border-color-light)',
  background: 'var(--background-color-subtle)',
});

export const iconButton = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '28px',
  height: '26px',
  padding: 0,
  border: 'none',
  borderRadius: '6px',
  background: 'transparent',
  color: 'var(--foreground-color-secondary)',
  cursor: 'pointer',
  transition: 'background-color .15s, color .15s, box-shadow .15s',
  '&:hover:not(:disabled)': {
    background: 'var(--background-color-white)',
    color: 'var(--foreground-color-emphasis)',
    boxShadow: 'var(--shadow-sm)',
  },
  '&:active:not(:disabled)': { background: 'var(--background-color-active)' },
  '&:focus-visible': { outline: '2px solid var(--border-color-focus)', outlineOffset: '1px' },
  '&:disabled': { opacity: 0.4, cursor: 'not-allowed' },
});

/** 带文字次级按钮（重新生成） */
export const textButton = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '5px',
  height: '30px',
  padding: '0 10px',
  border: '1px solid var(--border-color-light)',
  borderRadius: '7px',
  background: 'var(--background-color-white)',
  fontFamily: 'inherit',
  fontSize: '12px',
  color: 'var(--foreground-color)',
  cursor: 'pointer',
  transition: 'background-color .15s, border-color .15s, color .15s',
  '&:hover': { background: 'var(--background-color-hover)', borderColor: 'var(--border-color-strong)' },
  '&:focus-visible': { outline: '2px solid var(--border-color-focus)', outlineOffset: '1px' },
});

export const saveButton = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '5px',
  height: '30px',
  padding: '0 14px',
  border: 'none',
  borderRadius: '7px',
  background: 'var(--primary-color)',
  fontFamily: 'inherit',
  fontSize: '12.5px',
  fontWeight: 600,
  color: 'var(--primary-color-foreground)',
  cursor: 'pointer',
  transition: 'background-color .15s, box-shadow .15s',
  '&:hover': { background: 'var(--primary-color-hover)' },
  '&:active': { background: 'var(--primary-color-active)' },
  '&:focus-visible': { outline: '2px solid var(--border-color-focus)', outlineOffset: '2px' },
});

/** 统计 / 只读标记：胶囊形，弱于操作按钮但可读 */
export const pill = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '5px',
  height: '24px',
  padding: '0 10px',
  borderRadius: '9999px',
  border: '1px solid var(--border-color-light)',
  background: 'var(--background-color-subtle)',
  fontSize: '11.5px',
  lineHeight: 1,
  color: 'var(--foreground-color-secondary)',
  whiteSpace: 'nowrap',
});
export const readonlyPill = css({
  color: 'var(--warning-color)',
  background: 'color-mix(in srgb, var(--warning-color) 12%, transparent)',
  borderColor: 'color-mix(in srgb, var(--warning-color) 35%, transparent)',
});
