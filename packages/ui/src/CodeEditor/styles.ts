import { css } from '@emotion/css';

export const wrapClass = css({
  position: 'relative',
  '&:hover .code-editor-expand, &:focus-within .code-editor-expand': {
    opacity: 1,
    pointerEvents: 'auto',
  },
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

/** 编辑区尺寸由宿主传入（宽度/高度是运行时数据，不预设） */
export const editorSizeClass = (width: string, height: string) => css({ width, height });
