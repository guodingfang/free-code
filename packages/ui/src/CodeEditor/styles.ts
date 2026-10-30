import { css } from '@emotion/css';

export const wrapClass = css({
  position: 'relative',
  '&:hover .code-editor-tool, &:focus-within .code-editor-tool': {
    opacity: 1,
    pointerEvents: 'auto',
  },
});

/** 右下角悬浮工具条：格式化 / 展开，悬停或聚焦时由 wrapClass 控制显隐 */
export const toolbarClass = css({
  position: 'absolute',
  right: '12px',
  bottom: '12px',
  zIndex: 10,
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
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

/** 编辑区尺寸由宿主传入（宽度/高度是运行时数据，不预设） */
export const editorSizeClass = (width: string, height: string) => css({ width, height });
