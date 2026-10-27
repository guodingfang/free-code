import { css } from '@emotion/css';

export const cardCss = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '30px',
  position: 'relative',
  boxSizing: 'border-box',
  borderRadius: '10px',
});

export const iconCss = css({
  display: 'block',
  flex: '0 0 auto',
  objectFit: 'contain',
});

export const contentCss = css({
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
  gap: '20px',
});

export const itemCss = css({
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  gap: '24px',
});

export const labelCss = css({
  fontSize: '14px',
  fontWeight: 400,
  color: 'var(--el-text-color-regular)',
});

export const valueCss = css({
  fontSize: '20px',
  fontWeight: 600,
  color: 'var(--el-text-color-primary)',
});

export const emptyCss = css({
  fontSize: '14px',
  color: 'var(--el-text-color-secondary)',
});

export const overlayCss: Record<string, string> = {
  position: 'absolute',
  inset: '0',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontSize: '13px',
  color: '#909399',
  background: 'rgba(255, 255, 255, 0.6)',
  borderRadius: '10px',
};
