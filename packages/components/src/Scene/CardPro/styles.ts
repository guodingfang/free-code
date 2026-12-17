import { css } from '@emotion/css';

/** 卡片外框 */
export const cardCss = () =>
  css({
    background: 'var(--el-bg-color)',
    border: '1px solid var(--el-border-color-light)',
    display: 'flex',
    flexDirection: 'column',
  });

export const headerCss = css({
  // 与原系统 fx-card 头部同高（64px），标题区才有纵向呼吸感
  minHeight: '64px',
  padding: '0 20px',
  borderBottom: '1px solid var(--border-color-light)',
  boxSizing: 'border-box',
  overflow: 'hidden',
  display: 'flex',
  flexDirection: 'column',
});

export const headerMainCss = css({
  flex: 1,
  display: 'flex',
  alignItems: 'center',
});

export const titleIconCss = css({
  display: 'inline-flex',
  alignItems: 'center',
  flexShrink: 0,
  marginRight: '8px',
  fontSize: '18px',
  lineHeight: 0,
  color: 'var(--foreground-color-emphasis)',
});

export const titlePlainCss = css({
  borderLeft: 'none',
  paddingLeft: 0,
});

/** 标题：占满剩余宽度，给右侧的副标题 / 插槽内容让位 */
export const titleCss = css({
  flex: 1,
  minWidth: 0,
  maxWidth: '100%',
  fontSize: '18px',
  fontWeight: 500,
  lineHeight: 1.4,
  color: 'var(--foreground-color-emphasis)',
  // 左侧主色竖条：原系统卡片标题的视觉锚点，换主色时跟着变
  borderLeft: '3px solid var(--primary-color)',
  paddingLeft: '8px',
});

/** 副标题：跟在标题后面，弱化一级；右侧留出间距，避免贴上头部插槽内容 */
export const subtitleCss = css({
  flexShrink: 0,
  marginLeft: '8px',
  marginRight: '8px',
  fontSize: '14px',
  lineHeight: 1.4,
  color: 'var(--foreground-color-secondary)',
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
    position: 'relative',
    flex: 1,
    transition: 'max-height 0.3s ease-in-out',
    overflow: 'hidden',
    maxHeight: collapsed ? '0px' : maxHeight,
  });

export const cornerAccentCss = css({
  position: 'absolute',
  inset: 0,
  pointerEvents: 'none',
  '&::before, &::after': {
    content: '""',
    position: 'absolute',
    width: '12px',
    height: '12px',
  },
  '&::before': {
    top: 0,
    right: 0,
    borderTop: '2px solid var(--primary-color)',
    borderRight: '2px solid var(--primary-color)',
  },
  '&::after': {
    left: 0,
    bottom: 0,
    borderBottom: '2px solid var(--primary-color)',
    borderLeft: '2px solid var(--primary-color)',
  },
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
