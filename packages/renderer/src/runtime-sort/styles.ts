import { css } from '@emotion/css';

/**
 * 抽屉是渲染在 ThemeProvider 内部的 fixed 层（不 Teleport），
 * 颜色全部走运行时 token；micro 的 applyThemeToRoot=false 也能继承。
 */
const surface = 'var(--background-color, #ffffff)';
const text = 'var(--foreground-color, #3f3f46)';
const textSecondary = 'var(--foreground-color-secondary, #71717a)';
const border = 'var(--border-color, #e4e4e7)';
const borderLight = 'var(--border-color-light, #ececee)';
const hover = 'var(--background-color-hover, #f4f4f5)';
const active = 'var(--background-color-active, #e4e4e7)';
const primary = 'var(--primary-color, #3185dc)';
const primaryForeground = 'var(--primary-color-foreground, #ffffff)';
const warning = 'var(--warning-color, #e6a23c)';

const boxSizing = { boxSizing: 'border-box' } as const;

export const fabClass = css({
  position: 'fixed',
  right: 'calc(16px + env(safe-area-inset-right, 0px))',
  bottom: 'calc(16px + env(safe-area-inset-bottom, 0px))',
  zIndex: 1200,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '6px',
  height: '40px',
  padding: '0 14px',
  border: `1px solid ${border}`,
  borderRadius: '999px',
  background: surface,
  color: text,
  boxShadow: 'var(--shadow-md, 0 4px 16px rgba(0, 0, 0, 0.12))',
  cursor: 'pointer',
  fontFamily: 'inherit',
  fontSize: '13px',
  lineHeight: '1',
  transition: 'background-color 0.16s ease, transform 0.16s ease',
  ...boxSizing,
  '&:hover': { background: hover },
  '&:active': { transform: 'scale(0.97)' },
  '&:focus-visible': { outline: `2px solid ${primary}`, outlineOffset: '2px' },
  '@media (max-width: 640px)': { width: '48px', height: '48px', padding: '0', gap: '0' },
  '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
});

export const fabLabelClass = css({
  '@media (max-width: 640px)': { display: 'none' },
});

export const drawerClass = css({
  position: 'fixed',
  top: 0,
  right: 0,
  zIndex: 1200,
  display: 'flex',
  flexDirection: 'column',
  width: 'min(400px, 100vw)',
  height: '100dvh',
  background: surface,
  color: text,
  borderLeft: `1px solid ${border}`,
  boxShadow: 'var(--shadow-lg, -8px 0 24px rgba(0, 0, 0, 0.14))',
  fontFamily: 'var(--font-family-base, system-ui, -apple-system, "Segoe UI", sans-serif)',
  fontSize: '13px',
  lineHeight: '1.5',
  ...boxSizing,
  '& *, & *::before, & *::after': { boxSizing: 'border-box' },
  '@media (max-width: 640px)': { width: '100vw', borderLeft: 'none' },
});

export const headerClass = css({
  display: 'flex',
  alignItems: 'flex-start',
  justifyContent: 'space-between',
  gap: '12px',
  padding: '14px 16px 12px',
  borderBottom: `1px solid ${borderLight}`,
  flexShrink: 0,
});

export const titleClass = css({
  display: 'block',
  fontSize: '14px',
  fontWeight: 600,
  color: 'var(--foreground-color-emphasis, #18181b)',
});

export const scopeHintClass = css({
  display: 'block',
  marginTop: '2px',
  fontSize: '12px',
  color: textSecondary,
});

export const bodyClass = css({
  flex: '1 1 auto',
  minHeight: 0,
  overflowY: 'auto',
  overscrollBehavior: 'contain',
  padding: '10px 12px 12px',
});

export const footerClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '8px',
  padding: '10px 12px',
  borderTop: `1px solid ${borderLight}`,
  flexShrink: 0,
  paddingBottom: 'calc(10px + env(safe-area-inset-bottom, 0px))',
});

export const footerGroupClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '4px',
  minWidth: 0,
});

export const iconButtonClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '30px',
  height: '30px',
  border: 'none',
  borderRadius: 'var(--border-radius-sm, 4px)',
  background: 'transparent',
  color: textSecondary,
  cursor: 'pointer',
  flexShrink: 0,
  ...boxSizing,
  '&:hover': { background: hover, color: text },
  '&:focus-visible': { outline: `2px solid ${primary}`, outlineOffset: '1px' },
});

export const smallIconButtonClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '26px',
  height: '26px',
  padding: 0,
  border: 'none',
  borderRadius: 'var(--border-radius-sm, 4px)',
  background: 'transparent',
  color: textSecondary,
  cursor: 'pointer',
  flexShrink: 0,
  ...boxSizing,
  '&:hover:not(:disabled)': { background: hover, color: text },
  '&:disabled': { opacity: 0.35, cursor: 'not-allowed' },
  '&:focus-visible': { outline: `2px solid ${primary}`, outlineOffset: '1px' },
});

export const textButtonClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '4px',
  height: '30px',
  padding: '0 8px',
  border: 'none',
  borderRadius: 'var(--border-radius-sm, 4px)',
  background: 'transparent',
  color: textSecondary,
  cursor: 'pointer',
  fontFamily: 'inherit',
  fontSize: '12px',
  whiteSpace: 'nowrap',
  ...boxSizing,
  '&:hover:not(:disabled)': { background: hover, color: text },
  '&:disabled': { opacity: 0.4, cursor: 'not-allowed' },
  '&:focus-visible': { outline: `2px solid ${primary}`, outlineOffset: '1px' },
});

export const primaryButtonClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  height: '30px',
  padding: '0 14px',
  border: 'none',
  borderRadius: 'var(--border-radius-sm, 4px)',
  background: primary,
  color: primaryForeground,
  cursor: 'pointer',
  fontFamily: 'inherit',
  fontSize: '12px',
  fontWeight: 500,
  whiteSpace: 'nowrap',
  ...boxSizing,
  '&:hover': { filter: 'brightness(1.06)' },
  '&:focus-visible': { outline: `2px solid ${primary}`, outlineOffset: '2px' },
});

export const statusClass = css({
  fontSize: '11px',
  color: textSecondary,
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
});

export const statusWarningClass = css({
  color: warning,
});

export const listClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '2px',
});

export const rowClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '4px',
  minHeight: '38px',
  padding: '3px 4px 3px 0',
  border: `1px solid transparent`,
  borderRadius: 'var(--border-radius-sm, 4px)',
  cursor: 'grab',
  userSelect: 'none',
  '&:hover': { background: hover },
  '&[data-dragging="true"]': { opacity: 0.45 },
});

export const rowDropBeforeClass = css({
  boxShadow: `inset 0 2px 0 0 ${primary}`,
});

export const rowDropAfterClass = css({
  boxShadow: `inset 0 -2px 0 0 ${primary}`,
});

export const rowDropInnerClass = css({
  borderColor: primary,
  background: 'color-mix(in srgb, var(--primary-color, #3185dc) 8%, transparent)',
});

export const gripClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '18px',
  color: 'var(--foreground-color-disabled, #a1a1aa)',
  flexShrink: 0,
  cursor: 'grab',
});

export const rowLabelClass = css({
  flex: '1 1 auto',
  minWidth: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});

export const badgeClass = css({
  flexShrink: 0,
  padding: '0 6px',
  borderRadius: '999px',
  background: active,
  color: textSecondary,
  fontSize: '10px',
  lineHeight: '16px',
  whiteSpace: 'nowrap',
});

export const slotRowClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '4px',
  minHeight: '32px',
  marginTop: '2px',
  padding: '2px 4px 2px 0',
  borderRadius: 'var(--border-radius-sm, 4px)',
  border: '1px dashed transparent',
  color: textSecondary,
  fontSize: '12px',
  cursor: 'default',
  '&:hover': { background: hover },
});

export const emptyClass = css({
  padding: '28px 12px',
  textAlign: 'center',
  color: textSecondary,
  fontSize: '12px',
});

export const hintClass = css({
  padding: '2px 2px 8px',
  color: textSecondary,
  fontSize: '12px',
});

export const breadcrumbClass = css({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: '2px',
  padding: '2px 0 8px',
  fontSize: '12px',
  color: textSecondary,
});

export const breadcrumbButtonClass = css({
  padding: '2px 4px',
  border: 'none',
  borderRadius: 'var(--border-radius-sm, 4px)',
  background: 'transparent',
  color: 'inherit',
  fontFamily: 'inherit',
  fontSize: 'inherit',
  cursor: 'pointer',
  ...boxSizing,
  '&:hover': { background: hover, color: text },
  '&[data-current="true"]': { color: 'var(--foreground-color-emphasis, #18181b)', fontWeight: 500, cursor: 'default' },
});

export const switchClass = css({
  display: 'flex',
  flexWrap: 'wrap',
  gap: '4px',
  padding: '0 0 8px',
});

export const switchButtonClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '4px',
  height: '26px',
  padding: '0 8px',
  border: `1px solid ${border}`,
  borderRadius: '999px',
  background: 'transparent',
  color: textSecondary,
  fontFamily: 'inherit',
  fontSize: '12px',
  cursor: 'pointer',
  ...boxSizing,
  '&:hover': { background: hover },
  '&[data-active="true"]': {
    borderColor: primary,
    color: primary,
    background: 'color-mix(in srgb, var(--primary-color, #3185dc) 10%, transparent)',
  },
});

export const rootDropClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  height: '30px',
  margin: '0 0 8px',
  border: `1px dashed ${border}`,
  borderRadius: 'var(--border-radius-sm, 4px)',
  color: textSecondary,
  fontSize: '11px',
  transition: 'border-color 0.12s ease, color 0.12s ease',
  '&[data-active="true"]': { borderColor: primary, color: primary },
});

export const countClass = css({
  marginLeft: '4px',
  fontSize: '10px',
  opacity: 0.75,
});
