import { css } from '@emotion/css';

export const tabPanelPageCss = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '10px',
});

export const headerCss = css({
  flexShrink: 0,
});

/** 内容区：纵向排列，间距由 contentGap 运行时内联 */
export const contentCss = css({
  display: 'flex',
  flexDirection: 'column',
});
