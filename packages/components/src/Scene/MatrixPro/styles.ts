import { css } from '@emotion/css';

export const rootCss = css({
  position: 'relative',
  display: 'flex',
  flexDirection: 'column',
  width: '100%',
  minWidth: 0,
  minHeight: 0,
});

export const containerCss = css({
  flex: 1,
  display: 'flex',
  minWidth: 0,
  minHeight: 0,
  overflow: 'hidden',
});

export const labelColumnCss = css({
  flex: 'none',
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden',
});

export const labelCellCss = css({
  boxSizing: 'border-box',
  paddingRight: '6px',
  fontSize: '12px',
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
});

export const scrollCss = css({
  flex: 1,
  minWidth: 0,
  overflowX: 'auto',
  overflowY: 'hidden',
  paddingBottom: '3px',
});

export const gridCss = css({
  display: 'grid',
});

export const cellCss = css({
  boxSizing: 'border-box',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  minWidth: 0,
  fontSize: '12px',
  whiteSpace: 'nowrap',
  overflow: 'hidden',
});
