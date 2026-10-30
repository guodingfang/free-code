import { css } from '@emotion/css';

export const listCss = css({
  display: 'flex',
  flexDirection: 'column',
  boxSizing: 'border-box',
});

export const borderedCss = css({
  border: '1px solid var(--el-border-color)',
  borderRadius: 'var(--el-border-radius-base)',
  overflow: 'hidden',
});

export const headerCss = css({
  padding: '12px 16px',
  fontSize: '14px',
  fontWeight: 600,
  color: 'var(--el-text-color-primary)',
  background: 'var(--el-fill-color-light)',
});

/** 只有下面有内容时标题才需要分隔线，否则空列表的标题会拖一条孤线 */
export const headerSplitCss = css({
  borderBottom: '1px solid var(--el-border-color)',
});

export const itemCss = css({
  display: 'flex',
  alignItems: 'flex-start',
  gap: '12px',
  padding: '12px 16px',
  boxSizing: 'border-box',
});

export const itemSmallCss = css({ padding: '8px 12px' });

export const itemLargeCss = css({ padding: '16px 20px' });

export const itemSplitCss = css({
  borderBottom: '1px solid var(--el-border-color-lighter)',
  '&:last-child': { borderBottom: 'none' },
});

export const contentCss = css({
  flex: 1,
  minWidth: 0,
  display: 'flex',
  flexDirection: 'column',
  gap: '4px',
});

export const titleCss = css({
  fontSize: '14px',
  lineHeight: 1.5,
  color: 'var(--el-text-color-primary)',
  wordBreak: 'break-word',
});

export const titleSmallCss = css({ fontSize: '13px' });

export const titleLargeCss = css({ fontSize: '16px' });

export const descriptionCss = css({
  fontSize: '13px',
  lineHeight: 1.5,
  color: 'var(--el-text-color-secondary)',
  wordBreak: 'break-word',
});

export const extraCss = css({
  flexShrink: 0,
  display: 'flex',
  alignItems: 'center',
  fontSize: '13px',
  color: 'var(--el-text-color-secondary)',
});

export const emptyWrapCss = css({
  padding: '24px 16px',
});
