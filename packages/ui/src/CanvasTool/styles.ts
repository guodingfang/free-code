import { css } from '@emotion/css';

/**
 * 画布浮动条与排序面板的样式（Emotion）。
 *
 * 颜色全部走运行时 token：editor 与 renderer、亮色与暗色、micro 子应用都是同一份。
 */
const surface = 'var(--background-color, #ffffff)';
const text = 'var(--foreground-color, #3f3f46)';
const textSecondary = 'var(--foreground-color-secondary, #71717a)';
const textDisabled = 'var(--foreground-color-disabled, #a1a1aa)';
const border = 'var(--border-color, #e4e4e7)';
const borderLight = 'var(--border-color-light, #ececee)';
const hover = 'var(--background-color-hover, #f4f4f5)';
const primary = 'var(--primary-color, #3185dc)';

const boxSizing = { boxSizing: 'border-box' } as const;

export const barClass = css({
  position: 'fixed',
  // 页面容器 / ElScrollbar 滚动条是 10000；浮动条与排序面板必须压过它才不会被滚动条挡住
  zIndex: 10030,
  display: 'inline-flex',
  alignItems: 'center',
  gap: '2px',
  height: '30px',
  padding: '0 4px 0 8px',
  border: `1px solid color-mix(in srgb, ${primary} 26%, transparent)`,
  borderRadius: '8px',
  background: `color-mix(in srgb, ${primary} 10%, ${surface})`,
  color: `color-mix(in srgb, ${primary} 80%, ${text})`,
  boxShadow: 'var(--shadow-md, 0 4px 12px rgba(0, 0, 0, 0.08))',
  whiteSpace: 'nowrap',
  fontFamily: 'inherit',
  fontSize: '11px',
  lineHeight: '16px',
  ...boxSizing,
});

export const nameClass = css({
  maxWidth: '120px',
  marginRight: '2px',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  flexShrink: 0,
});

/** 名称可点进入重命名时给手型 */
export const nameEditableClass = css({ cursor: 'text' });

/**
 * 重命名输入框：宽度与名称省略宽度一致，不再比名称本身宽一圈。
 *
 * 之前固定 132px + 主色描边，视觉上比整条浮动条还抢眼；改用与条同高的
 * 白底小框，只靠底色与微描边区分「正在编辑」，不额外加粗边框。
 */
/** 编辑态宽度上下限：短名不浪费空白，长名不截断到看不清 */
export const MIN_INPUT_WIDTH = 56;
export const MAX_INPUT_WIDTH = 132;

/** 隐藏镜像：与输入框字号/字重完全一致，只用于量宽度 */
export const nameMirrorClass = css({
  position: 'absolute',
  visibility: 'hidden',
  pointerEvents: 'none',
  whiteSpace: 'pre',
  fontFamily: 'inherit',
  fontSize: '11px',
  lineHeight: '16px',
  left: 0,
  top: 0,
});

export const nameInputClass = css({
  width: '104px',
  height: '22px',
  marginRight: '2px',
  padding: '0 6px',
  border: `1px solid color-mix(in srgb, ${primary} 30%, transparent)`,
  borderRadius: '5px',
  background: surface,
  color: text,
  fontFamily: 'inherit',
  fontSize: '11px',
  lineHeight: '20px',
  outline: 'none',
  boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${primary} 12%, transparent)`,
  transition: 'border-color 0.14s ease, box-shadow 0.14s ease',
  '&:focus': {
    borderColor: `color-mix(in srgb, ${primary} 60%, transparent)`,
    boxShadow: `0 0 0 2px color-mix(in srgb, ${primary} 14%, transparent)`,
  },
  ...boxSizing,
});

export const barButtonClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '22px',
  height: '22px',
  padding: 0,
  border: 0,
  borderRadius: '4px',
  background: 'transparent',
  color: 'inherit',
  cursor: 'pointer',
  fontFamily: 'inherit',
  '&:hover': { background: `color-mix(in srgb, ${primary} 12%, transparent)` },
  '&:active': { background: `color-mix(in srgb, ${primary} 18%, transparent)` },
  '&:disabled': { opacity: 0.35, cursor: 'not-allowed' },
});

export const barHintClass = css({ marginLeft: '6px', fontSize: '10px', color: textSecondary });

/* ───────────── 排序面板 ───────────── */

/** 面板尺寸：anchor / 浮动条计算「面板往哪边展开」时也要用，抽成常量避免两处不一致 */
export const ORDER_PANEL_WIDTH = 312;
export const ORDER_PANEL_MAX_HEIGHT = 360;

export const panelClass = css({
  position: 'absolute',
  zIndex: 1,
  display: 'flex',
  flexDirection: 'column',
  width: `${ORDER_PANEL_WIDTH}px`,
  maxHeight: `${ORDER_PANEL_MAX_HEIGHT}px`,
  overflow: 'hidden',
  border: `1px solid ${border}`,
  borderRadius: '10px',
  background: surface,
  color: text,
  boxShadow: 'var(--shadow-lg, 0 12px 32px rgba(0, 0, 0, 0.12))',
  fontFamily: 'inherit',
  fontSize: '11px',
  whiteSpace: 'normal',
  ...boxSizing,
});

export const panelHeaderClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  padding: '6px 10px',
  borderBottom: `1px solid ${borderLight}`,
  color: textSecondary,
  flexShrink: 0,
});

export const panelWarningClass = css({
  display: 'flex',
  alignItems: 'flex-start',
  gap: '4px',
  padding: '6px 10px',
  borderBottom: `1px solid ${borderLight}`,
  background: 'color-mix(in srgb, var(--warning-color, #e6a23c) 8%, transparent)',
  color: 'var(--warning-color, #e6a23c)',
  fontSize: '10.5px',
  lineHeight: '16px',
  flexShrink: 0,
});

export const panelBodyClass = css({
  flex: 1,
  minHeight: 0,
  overflowY: 'auto',
  padding: '8px',
  // 拖动时内容高度会变，滚动条出现/消失会造成布局抖动：用 stable 预留它的位置
  scrollbarGutter: 'stable',
  // 默认滚动条在深色滑块下就是一条粗黑线，这里统一成细的、和面板同色系
  scrollbarWidth: 'thin',
  scrollbarColor: `var(--border-color-strong, #d4d4d8) transparent`,
  '&::-webkit-scrollbar': { width: '6px', height: '6px' },
  '&::-webkit-scrollbar-track': { background: 'transparent' },
  '&::-webkit-scrollbar-thumb': {
    borderRadius: '999px',
    background: 'var(--border-color-strong, #d4d4d8)',
  },
  '&::-webkit-scrollbar-thumb:hover': {
    background: 'var(--foreground-color-disabled, #a1a1aa)',
  },
});

export const sectionBlockClass = css({
  // 相邻分组之间留出间距；用相邻选择器而不是 marginTop，第一组不会顶出一截
  '& + &': { marginTop: '10px' },
});

export const sectionTitleClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '4px',
  padding: '0 2px 2px',
  fontWeight: 600,
  color: text,
});

export const sectionCountClass = css({ fontWeight: 400, color: textDisabled });

export const rowClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  marginTop: '4px',
  padding: '5px 6px',
  border: `1px solid ${borderLight}`,
  borderRadius: '6px',
  background: surface,
  cursor: 'grab',
  '&:active': { cursor: 'grabbing' },
  ...boxSizing,
});

/**
 * 正在被拖的那一行：虚线主色边框 + 轻微抬升。
 *
 * 不在这里设 opacity：dnd 包装（SortableRow）自己会把整行压到 0.4，
 * 两处叠加会淡到看不清。
 */
export const rowDraggingClass = css({
  // 只留一个虚线主色框：拖动中整行已被 dnd 压到 0.4，再叠背景色块会显得脏
  borderStyle: 'dashed',
  borderColor: primary,
  cursor: 'grabbing',
});

export const rowNameClass = css({
  flex: 1,
  minWidth: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});

export const rowHiddenClass = css({
  color: textDisabled,
  textDecoration: 'line-through',
});

export const rowChipClass = css({
  flexShrink: 0,
  maxWidth: '80px',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  // 必须有 nowrap：只有 ellipsis 时会折行（表达式被挤成三行，把行高撑起来）
  whiteSpace: 'nowrap',
  padding: '0 4px',
  borderRadius: '3px',
  background: 'var(--background-color-subtle, #f4f4f5)',
  fontFamily: 'monospace',
  fontSize: '10px',
  color: textSecondary,
});

export const rowIconButtonClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '20px',
  height: '20px',
  padding: 0,
  border: 0,
  borderRadius: '4px',
  background: 'transparent',
  color: textSecondary,
  cursor: 'pointer',
  fontFamily: 'inherit',
  '&:hover': { background: hover, color: text },
  '&:disabled': { opacity: 0.35, cursor: 'not-allowed' },
});

/**
 * 固定按钮激活态：已固定的一侧用主色高亮。
 * 只靠 icon 描边粗细区分太弱（缩到 11px 基本看不出），必须有颜色差异。
 */
export const rowIconButtonActiveClass = css({
  background: 'color-mix(in srgb, var(--primary-color, #3185dc) 12%, transparent)',
  color: 'var(--primary-color, #3185dc)',
  '&:hover': {
    background: 'color-mix(in srgb, var(--primary-color, #3185dc) 18%, transparent)',
    color: 'var(--primary-color, #3185dc)',
  },
});

export const gripClass = css({
  flexShrink: 0,
  display: 'inline-flex',
  alignItems: 'center',
  color: textDisabled,
  cursor: 'grab',
  '&:active': { cursor: 'grabbing' },
});

/** 色点兼显隐开关：有色 = 显示中，灰 = 已隐藏 */
export const dotClass = css({
  flexShrink: 0,
  width: '10px',
  height: '10px',
  padding: 0,
  border: 0,
  borderRadius: '50%',
  background: primary,
  cursor: 'pointer',
  boxShadow: 'inset 0 0 0 1px rgba(0, 0, 0, 0.1)',
});

export const dotOffClass = css({ background: textDisabled, boxShadow: 'none' });

export const panelFooterClass = css({
  padding: '6px 10px',
  borderTop: `1px solid ${borderLight}`,
  color: textDisabled,
  fontSize: '10px',
  flexShrink: 0,
});

export const panelEmptyClass = css({ padding: '8px 2px', color: textDisabled });
