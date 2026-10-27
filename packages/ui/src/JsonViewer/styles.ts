import { css } from '@emotion/css';

export const rootClass = css({
  position: 'relative',
  boxSizing: 'border-box',
  width: '100%',
  overflow: 'hidden',
  fontSize: '13px',
  lineHeight: 1.7,
  background: 'var(--background-color)',
  '&:hover .json-viewer-expand, &:focus-within .json-viewer-expand': {
    opacity: 1,
    pointerEvents: 'auto',
  },
  '&:hover .json-viewer-toolbar, &:focus-within .json-viewer-toolbar': {
    opacity: 1,
    pointerEvents: 'auto',
  },
  '& .vjs-tree': {
    padding: '6px 10px',
    minWidth: 'max-content',
  },
  '& .vjs-tree-node': {
    whiteSpace: 'nowrap',
  },
});

// 滚动容器与全屏按钮分离：按钮绝对定位于外层（overflow: hidden），不随内容滚动
export const scrollClass = css({
  width: '100%',
  height: '100%',
  overflow: 'auto',
});

export const expandBtnClass = css({
  position: 'absolute',
  right: '12px',
  bottom: '12px',
  zIndex: 10,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '26px',
  height: '26px',
  padding: '4px',
  border: 'none',
  borderRadius: '6px',
  background: 'var(--primary-color)',
  color: 'var(--primary-color-foreground)',
  cursor: 'pointer',
  boxShadow: 'var(--shadow-md)',
  opacity: 0,
  pointerEvents: 'none',
  transition: 'opacity 0.2s',
  '&:hover': {
    background: 'var(--primary-color-hover)',
  },
  '&:focus-visible': {
    opacity: 1,
    pointerEvents: 'auto',
    outline: '2px solid var(--border-color-focus)',
    outlineOffset: '2px',
  },
});

// 右下角「展开 / 收起」工具栏：紧挨全屏按钮左侧，与它一样 hover / 聚焦时才显示
// right = 12（容器边距）+ 26（全屏按钮宽）+ 6（间距）
export const toolbarClass = css({
  position: 'absolute',
  right: '44px',
  bottom: '12px',
  zIndex: 10,
  display: 'inline-flex',
  gap: '4px',
  opacity: 0,
  pointerEvents: 'none',
  transition: 'opacity 0.2s',
});

export const toolBtnClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '26px',
  height: '26px',
  padding: '4px',
  border: 'none',
  borderRadius: '6px',
  background: 'var(--primary-color)',
  color: 'var(--primary-color-foreground)',
  cursor: 'pointer',
  boxShadow: 'var(--shadow-md)',
  '&:hover': {
    background: 'var(--primary-color-hover)',
  },
  '&:focus-visible': {
    outline: '2px solid var(--border-color-focus)',
    outlineOffset: '2px',
  },
});

export const emptyClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '100%',
  height: '100%',
  minHeight: '40px',
  fontSize: '12px',
  color: 'var(--foreground-color-disabled)',
});

export const boxedClass = css({
  border: '1px solid var(--border-color-light)',
  borderRadius: '6px',
});

export const darkClass = css({
  background: 'var(--background-color)',
  borderColor: 'var(--border-color-light)',
  color: 'var(--foreground-color)',
});

export const indexClass = css({
  display: 'inline-block',
  minWidth: '30px',
  marginRight: '4px',
  color: 'var(--foreground-color-secondary)',
  fontStyle: 'italic',
  textAlign: 'right',
  userSelect: 'none',
});

export const actionClass = css({
  display: 'inline-block',
  marginLeft: '8px',
  padding: '0 6px',
  fontSize: '12px',
  color: 'var(--foreground-color-active)',
  cursor: 'pointer',
  userSelect: 'none',
  '&:hover': { opacity: 0.8 },
});
