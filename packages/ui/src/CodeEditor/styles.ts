import { css } from '@emotion/css';

export const wrapClass = css({
  position: 'relative',
  // 显隐作用在整个胶囊上：按钮各自 opacity:0 会留下空位，看着像一个空卡片
  '&:hover .code-editor-toolbar, &:focus-within .code-editor-toolbar': {
    opacity: 1,
    pointerEvents: 'auto',
  },
  // 触屏没有 hover，直接常显
  '@media (hover: none)': {
    ' .code-editor-toolbar': {
      opacity: 1,
      pointerEvents: 'auto',
    },
  },
});

/**
 * 右下角悬浮工具条：格式化 / 展开 / 宿主自定义按钮。
 * 做成一个浅底胶囊（细边 + 微投影），按钮自身透明，避免三颗实心色块压在代码上。
 * 悬停或聚焦时由 wrapClass 控制整体显隐。
 */
export const toolbarClass = css({
  position: 'absolute',
  right: '10px',
  bottom: '10px',
  zIndex: 10,
  display: 'flex',
  alignItems: 'center',
  gap: '2px',
  padding: '2px',
  borderRadius: '8px',
  border: '1px solid var(--border-color-light)',
  background: 'var(--background-color)',
  boxShadow: 'var(--shadow-sm)',
  opacity: 0,
  pointerEvents: 'none',
  transition: 'opacity 0.18s',
});

export const toolBtnClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '24px',
  height: '24px',
  padding: '4px',
  border: 'none',
  borderRadius: '6px',
  background: 'transparent',
  color: 'var(--foreground-color-secondary)',
  cursor: 'pointer',
  transition: 'background-color 0.15s, color 0.15s',
  '&:hover': {
    background: 'var(--background-color-subtle)',
    color: 'var(--primary-color)',
  },
  '&:focus-visible': {
    background: 'var(--background-color-subtle)',
    color: 'var(--primary-color)',
    outline: '2px solid var(--border-color-focus)',
    outlineOffset: '1px',
  },
});

/** 编辑区尺寸由宿主传入（宽度/高度是运行时数据，不预设） */
export const editorSizeClass = (width: string, height: string) => css({ width, height });
