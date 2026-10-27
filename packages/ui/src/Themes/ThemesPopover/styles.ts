import { css } from '@emotion/css';

export const panelClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '16px',
  padding: '14px',
});

export const sectionClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '8px',
});

export const sectionTitleClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '8px',
  fontSize: '12px',
  fontWeight: 500,
  lineHeight: '16px',
  color: 'var(--foreground-color-secondary)',
});

export const colorValueClass = css({
  fontFamily: 'var(--font-family-mono)',
  fontSize: '11px',
  fontWeight: 400,
  letterSpacing: '.02em',
  color: 'var(--foreground-color-secondary)',
});

/** 明暗模式分段控件：比开关更直观，两个选项一眼可见 */
export const modeGroupClass = css({
  display: 'grid',
  gridTemplateColumns: '1fr 1fr',
  gap: '2px',
  padding: '3px',
  border: '1px solid var(--border-color-light)',
  borderRadius: '9px',
  background: 'var(--background-color-subtle)',
});

export const modeButtonClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '6px',
  height: '30px',
  padding: 0,
  border: 'none',
  borderRadius: '7px',
  background: 'transparent',
  fontFamily: 'inherit',
  fontSize: '12px',
  color: 'var(--foreground-color-secondary)',
  cursor: 'pointer',
  transition: 'background-color .15s, color .15s, box-shadow .15s',
  '&:hover': { color: 'var(--foreground-color)' },
  '&:focus-visible': { outline: '2px solid var(--el-color-primary-light-5)', outlineOffset: '1px' },
});

export const modeButtonActiveClass = css({
  background: 'var(--background-color-white)',
  color: 'var(--foreground-color-emphasis)',
  fontWeight: 600,
  boxShadow: 'var(--shadow-sm)',
  '&:hover': { background: 'var(--background-color-white)', color: 'var(--foreground-color-emphasis)' },
});

export const swatchGridClass = css({
  display: 'grid',
  gridTemplateColumns: 'repeat(6, minmax(0, 1fr))',
  gap: '8px',
});

export const swatchClass = css({
  position: 'relative',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  height: '28px',
  padding: 0,
  border: '1px solid var(--border-color-light)',
  borderRadius: '7px',
  cursor: 'pointer',
  transition: 'transform .15s ease, box-shadow .15s ease',
  '&:hover': { transform: 'translateY(-1px)', boxShadow: 'var(--shadow-md)' },
  '&:active': { transform: 'translateY(0)' },
  '&:focus-visible': { outline: '2px solid var(--border-color-focus)', outlineOffset: '2px' },
});

/** 选中态：用色块自身的颜色做外圈，背景色不同的主题下都成立 */
export const swatchSelectedClass = css({
  outline: '2px solid var(--swatch-color)',
  outlineOffset: '2px',
});

export const swatchCheckClass = css({
  color: '#fff',
  filter: 'drop-shadow(0 1px 1px rgba(0, 0, 0, .45))',
});

export const footerClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '8px',
  paddingTop: '12px',
  borderTop: '1px solid var(--border-color-light)',
});

export const customColorClass = css({
  position: 'relative',
  display: 'inline-flex',
  alignItems: 'center',
  gap: '7px',
  height: '28px',
  padding: '0 8px 0 6px',
  borderRadius: '6px',
  fontSize: '12px',
  color: 'var(--foreground-color-secondary)',
  cursor: 'pointer',
  transition: 'background-color .15s, color .15s',
  '&:hover': { background: 'var(--background-color-hover)', color: 'var(--foreground-color)' },
  '&:focus-within': { outline: '2px solid var(--el-color-primary-light-5)', outlineOffset: '1px' },
});

export const customDotClass = css({
  width: '12px',
  height: '12px',
  flexShrink: 0,
  borderRadius: '50%',
  boxShadow: 'inset 0 0 0 1px var(--border-color-light)',
});

/** 原生取色器铺满整行，点文字也能唤起，且不会像弹层那样把 Popover 点关 */
export const colorInputClass = css({
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  padding: 0,
  border: 'none',
  opacity: 0,
  cursor: 'pointer',
});

export const resetButtonClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '4px',
  height: '28px',
  padding: '0 8px',
  border: 'none',
  borderRadius: '6px',
  background: 'transparent',
  fontFamily: 'inherit',
  fontSize: '12px',
  color: 'var(--foreground-color-secondary)',
  cursor: 'pointer',
  transition: 'background-color .15s, color .15s',
  '&:hover': { background: 'var(--background-color-hover)', color: 'var(--foreground-color-emphasis)' },
  '&:focus-visible': { outline: '2px solid var(--el-color-primary-light-5)', outlineOffset: '1px' },
});

export const referenceClass = css({
  display: 'inline-flex',
  alignItems: 'center',
});

export const referenceLabelClass = css({ paddingRight: '8px', cursor: 'pointer' });
export const referenceIconClass = css({ cursor: 'pointer' });
