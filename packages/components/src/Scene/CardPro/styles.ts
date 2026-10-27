import { css } from '@emotion/css';

/** 卡片外框（毛玻璃为可选项） */
export const cardCss = (glassCard: boolean) =>
  css({
    background: glassCard ? 'rgba(255, 255, 255, 0.08)' : 'var(--el-bg-color)',
    border: glassCard ? '1px solid var(--el-color-primary)' : '1px solid var(--el-border-color-light)',
    display: 'flex',
    flexDirection: 'column',
    ...(glassCard
      ? {
          backdropFilter: 'blur(10px)',
          padding: '20px',
        }
      : {}),
  });

export const headerCss = css({
  minHeight: '56px',
  overflow: 'hidden',
  display: 'flex',
  flexDirection: 'column',
});

export const headerMainCss = css({
  flex: 1,
  display: 'flex',
  alignItems: 'center',
  '.cardpro-title': {
    flex: 1,
    maxWidth: '100%',
    fontWeight: 500,
  },
  '.cardpro-subtitle': {
    marginLeft: '8px',
    fontSize: '12px',
    color: 'var(--el-text-color-secondary)',
  },
});

export const splitLineCss = css({
  display: 'flex',
  alignItems: 'center',
  '.after': {
    width: '46px',
    height: '1px',
    background: 'var(--el-color-primary)',
  },
  '.content': {
    flex: 1,
    height: '1px',
    backgroundColor: 'var(--el-border-color-light)',
  },
  '.before': {
    width: '14px',
    height: '2px',
    marginLeft: '4px',
  },
  '.before-1': {
    backgroundColor: '#d39156',
  },
  '.before-2': {
    backgroundColor: '#608fce',
  },
  '.before-3': {
    backgroundColor: '#81c4c5',
  },
});

export const collapseButtonCss = css({
  marginLeft: 'auto',
  display: 'flex',
  alignItems: 'center',
  cursor: 'pointer',
  gap: '4px',
  fontSize: '12px',
  color: 'var(--el-text-color-regular)',
});

export const collapseIconCss = (collapsed: boolean) =>
  css({
    transition: 'transform 0.3s',
    transform: collapsed ? 'rotate(90deg)' : 'rotate(270deg)',
  });

export const bodyCss = (collapsed: boolean, maxHeight: string) =>
  css({
    flex: 1,
    transition: 'max-height 0.3s ease-in-out',
    overflow: 'hidden',
    maxHeight: collapsed ? '0px' : maxHeight,
  });

export const footerCss = css({
  minHeight: '56px',
  padding: '0',
  display: 'flex',
  alignItems: 'center',
  borderTop: '1px solid var(--el-border-color-light)',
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
};
