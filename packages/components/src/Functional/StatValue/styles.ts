import { css } from '@emotion/css';

export const rootCss = css({
  display: 'flex',
  gap: '8px',
  minWidth: 0,
  lineHeight: 1.3,
});

export const textCss = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '2px',
  minWidth: 0,
});

export const labelCss = css({
  fontSize: '0.86em',
  lineHeight: 1.3,
  color: 'var(--foreground-color-secondary)',
});

export const valueRowCss = css({
  display: 'flex',
  alignItems: 'baseline',
  gap: '4px',
  minWidth: 0,
});

export const valueCss = css({
  fontSize: '1.43em',
  fontWeight: 600,
  lineHeight: 1.2,
  color: 'var(--foreground-color-emphasis)',
  fontVariantNumeric: 'tabular-nums',
});

export const unitCss = css({
  fontSize: '0.86em',
  lineHeight: 1.3,
  color: 'var(--foreground-color-secondary)',
  whiteSpace: 'nowrap',
});

export const compareRowCss = css({
  display: 'flex',
  alignItems: 'center',
  gap: '4px',
  minWidth: 0,
  fontSize: '0.86em',
  lineHeight: 1.3,
});

export const compareTextCss = css({
  color: 'var(--foreground-color-secondary)',
  opacity: 0.78,
  whiteSpace: 'nowrap',
});

export const compareValueCss = css({
  fontVariantNumeric: 'tabular-nums',
  whiteSpace: 'nowrap',
});

export const arrowCss = css({
  display: 'inline-flex',
  alignItems: 'center',
  flexShrink: 0,
});
