import { css } from '@emotion/css';

/**
 * 「页面定制」面板的样式（Emotion）。
 *
 * 颜色全部走运行时 token：独立渲染端、乾坤子应用、亮色与暗色都是同一份。
 * 抽成独立文件只是因为组件本身逻辑已够长，视觉规则与它无耦合。
 */

const surface = 'var(--background-color, #ffffff)';
const subtle = 'var(--background-color-subtle, #f4f4f5)';
const text = 'var(--foreground-color, #3f3f46)';
const textStrong = 'var(--foreground-color-emphasis, #18181b)';
const textSecondary = 'var(--foreground-color-secondary, #71717a)';
const textDisabled = 'var(--foreground-color-disabled, #a1a1aa)';
const border = 'var(--border-color, #e4e4e7)';
const borderLight = 'var(--border-color-light, #ececee)';
const hover = 'var(--background-color-hover, #f4f4f5)';
const primary = 'var(--primary-color, #3185dc)';
const primaryForeground = 'var(--primary-color-foreground, #ffffff)';
const warning = 'var(--warning-color, #e6a23c)';
const success = 'var(--success-color, #67c23a)';

const boxSizing = { boxSizing: 'border-box' } as const;
export const safeRight = 'calc(24px + env(safe-area-inset-right, 0px))';
export const safeBottom = 'calc(24px + env(safe-area-inset-bottom, 0px))';
/**
 * 页面容器 / ElScrollbar 滚动条是 10000，调整模式的元素范围框是 10020、浮动条是 10030；
 * 面板与悬浮入口必须压过范围框，否则会被选中高亮盖住。
 */
const dockZIndex = 10040;

/* ───────────────────── 悬浮入口 ───────────────────── */

/**
 * 悬浮入口：常驻小胶囊，可拖动。
 *
 * 视觉上收成「图标徽标 + 文字」两段：徽标给主色底，让它在深浅背景下都有清晰锚点，
 * 而不是一坨纯白小方块贴在页角。玻璃感的半透明底让它在图片 / 图表上也压得住。
 */
export const fabClass = css({
  position: 'fixed',
  zIndex: dockZIndex,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '7px',
  height: '34px',
  padding: '0 13px 0 6px',
  border: `1px solid ${border}`,
  borderRadius: '999px',
  // 半透明 + 背景模糊：压在深色图表上也读得清，不像一块实心贴纸
  background: `color-mix(in srgb, ${surface} 86%, transparent)`,
  backdropFilter: 'blur(10px) saturate(1.4)',
  WebkitBackdropFilter: 'blur(10px) saturate(1.4)',
  color: textSecondary,
  boxShadow: '0 6px 20px rgba(0, 0, 0, 0.14), 0 1px 3px rgba(0, 0, 0, 0.08)',
  cursor: 'grab',
  fontFamily: 'inherit',
  fontSize: '12px',
  fontWeight: 600,
  letterSpacing: '0.01em',
  lineHeight: '1',
  userSelect: 'none',
  ...boxSizing,
  transition: 'box-shadow 0.18s ease, border-color 0.18s ease, color 0.18s ease, transform 0.18s ease',
  '&:hover': {
    color: textStrong,
    borderColor: `color-mix(in srgb, ${primary} 45%, ${border})`,
    transform: 'translateY(-1px)',
    boxShadow: '0 10px 26px rgba(0, 0, 0, 0.18), 0 2px 6px rgba(0, 0, 0, 0.1)',
  },
  '&:active': { transform: 'translateY(0)' },
  '&:focus-visible': { outline: `2px solid ${primary}`, outlineOffset: '2px' },
  '@media (max-width: 640px)': { width: '34px', padding: '0', gap: '0' },
  '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
});

/** 调整中：徽标换成实底主色，整颗胶囊带主色描边，状态一眼看出 */
export const fabAdjustingClass = css({
  color: textStrong,
  borderColor: `color-mix(in srgb, ${primary} 45%, ${border})`,
});

/** 拖动中：提升层级并换成抓取光标，避免手松开前被 hover 态干扰 */
export const fabDraggingClass = css({
  cursor: 'grabbing',
  transform: 'none',
  boxShadow: 'var(--shadow-lg, 0 12px 32px rgba(0, 0, 0, 0.16))',
  transition: 'none',
});

/** 图标徽标：主色浅底 + 主色图标；调整中反色，给按钮一个视觉重心 */
export const fabIconClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
  width: '24px',
  height: '24px',
  borderRadius: '999px',
  background: `color-mix(in srgb, ${primary} 14%, transparent)`,
  color: primary,
});

export const fabIconAdjustingClass = css({
  background: primary,
  color: primaryForeground,
});

export const fabLabelClass = css({
  whiteSpace: 'nowrap',
  '@media (max-width: 640px)': { display: 'none' },
});

/* ───────────────────── 面板 ───────────────────── */

export const panelClass = css({
  position: 'fixed',
  right: safeRight,
  bottom: safeBottom,
  zIndex: dockZIndex,
  display: 'flex',
  flexDirection: 'column',
  width: 'min(380px, calc(100vw - 32px))',
  maxHeight: 'min(70vh, 560px)',
  overflow: 'hidden',
  border: `1px solid ${border}`,
  borderRadius: '14px',
  background: surface,
  color: text,
  boxShadow: 'var(--shadow-lg, 0 12px 32px rgba(0, 0, 0, 0.14))',
  fontFamily: 'inherit',
  fontSize: '13px',
  ...boxSizing,
});

export const headerClass = css({
  display: 'flex',
  alignItems: 'flex-start',
  gap: '10px',
  padding: '16px 16px 12px',
  flexShrink: 0,
});

export const headerIconClass = css({
  display: 'inline-flex',
  flexShrink: 0,
  alignItems: 'center',
  justifyContent: 'center',
  width: '34px',
  height: '34px',
  borderRadius: '10px',
  background: `color-mix(in srgb, ${primary} 12%, transparent)`,
  color: primary,
});

export const headerMainClass = css({ flex: 1, minWidth: 0 });

export const titleClass = css({
  margin: 0,
  fontSize: '15px',
  fontWeight: 600,
  lineHeight: '22px',
  color: textStrong,
  letterSpacing: '-0.01em',
});

export const subtitleClass = css({
  margin: '2px 0 0',
  fontSize: '12px',
  lineHeight: '18px',
  color: textSecondary,
});

export const closeButtonClass = css({
  display: 'inline-flex',
  flexShrink: 0,
  alignItems: 'center',
  justifyContent: 'center',
  width: '28px',
  height: '28px',
  padding: 0,
  border: 0,
  borderRadius: '8px',
  background: 'transparent',
  color: textSecondary,
  cursor: 'pointer',
  transition: 'background-color 0.14s ease, color 0.14s ease',
  '&:hover': { background: hover, color: text },
  '&:focus-visible': { outline: `2px solid ${primary}`, outlineOffset: '1px' },
});

/* 操作区：主操作 + 次操作 */
/* 已隐藏列表 */
export const bodyClass = css({
  flex: 1,
  minHeight: 0,
  overflowY: 'auto',
  display: 'flex',
  flexDirection: 'column',
  gap: '10px',
  padding: '0 16px 14px',
});

/** 模块卡：每个可定制能力一块，后续新增模块直接追加同结构即可 */
/**
 * 面板内的分区：**不画边框**。
 *
 * 面板自己已经有一层边框 + 阴影，内部再套卡片就是双重描边，视觉很闷；
 * 用细分隔线 + 内边距分区更轻。
 */
export const moduleCardClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '8px',
  paddingTop: '10px',
  borderTop: `1px solid ${borderLight}`,
  '&:first-of-type': { paddingTop: 0, borderTop: 'none' },
});

export const moduleHeaderClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
});

export const moduleTitleClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  fontSize: '13px',
  fontWeight: 600,
  lineHeight: '20px',
  color: textStrong,
});

export const moduleHintClass = css({
  margin: 0,
  fontSize: '11.5px',
  lineHeight: '17px',
  color: textDisabled,
});

export const sectionTitleClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '5px',
  fontSize: '12px',
  fontWeight: 500,
  color: textSecondary,
});

export const countChipClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  minWidth: '18px',
  height: '18px',
  padding: '0 5px',
  borderRadius: '9px',
  background: subtle,
  fontSize: '11px',
  fontWeight: 600,
  color: textSecondary,
});

export const hiddenRowClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  padding: '6px 8px',
  borderRadius: '8px',
  background: subtle,
  transition: 'background-color 0.14s ease',
  '&:hover': { background: hover },
});

export const hiddenNameClass = css({
  flex: 1,
  minWidth: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  fontSize: '12.5px',
  lineHeight: '18px',
  color: text,
});

export const hiddenTypeClass = css({
  flexShrink: 0,
  fontSize: '11px',
  color: textDisabled,
});

export const restoreButtonClass = css({
  display: 'inline-flex',
  flexShrink: 0,
  alignItems: 'center',
  gap: '4px',
  height: '26px',
  padding: '0 9px',
  border: 0,
  borderRadius: '7px',
  background: `color-mix(in srgb, ${primary} 10%, transparent)`,
  color: primary,
  cursor: 'pointer',
  fontFamily: 'inherit',
  fontSize: '11.5px',
  fontWeight: 500,
  transition: 'background-color 0.14s ease',
  '&:hover': { background: `color-mix(in srgb, ${primary} 16%, transparent)` },
  '&:focus-visible': { outline: `2px solid ${primary}`, outlineOffset: '1px' },
});

/** 功能行：左侧图标 + 文案，右侧开关 */
export const featureRowClass = css({
  display: 'flex',
  alignItems: 'flex-start',
  gap: '10px',
  padding: '12px',
  border: `1px solid ${borderLight}`,
  borderRadius: '10px',
  background: surface,
  transition: 'border-color 0.14s ease, background-color 0.14s ease',
});

export const featureRowActiveClass = css({
  borderColor: `color-mix(in srgb, ${primary} 40%, transparent)`,
  background: `color-mix(in srgb, ${primary} 5%, transparent)`,
});

export const featureIconClass = css({
  display: 'inline-flex',
  flexShrink: 0,
  alignItems: 'center',
  justifyContent: 'center',
  width: '28px',
  height: '28px',
  borderRadius: '8px',
  background: subtle,
  color: textSecondary,
});

export const featureIconActiveClass = css({
  background: `color-mix(in srgb, ${primary} 14%, transparent)`,
  color: primary,
});

export const featureMainClass = css({ flex: 1, minWidth: 0 });

export const featureTitleClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  fontSize: '13px',
  fontWeight: 500,
  lineHeight: '20px',
  color: textStrong,
});

export const featureDescClass = css({
  margin: '2px 0 0',
  fontSize: '11.5px',
  lineHeight: '17px',
  color: textSecondary,
});

/** 开关：44×24 轨道 + 18 圆点，开启时用主色 */
/* ───────────────────── 主操作 / 状态条 ───────────────────── */

/** 主按钮：进入调整模式的唯一入口（不再要用户先找开关） */
export const primaryButtonClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '6px',
  width: '100%',
  height: '36px',
  padding: '0 14px',
  border: 0,
  borderRadius: '9px',
  background: primary,
  color: primaryForeground,
  cursor: 'pointer',
  fontFamily: 'inherit',
  fontSize: '13px',
  fontWeight: 600,
  ...boxSizing,
  transition: 'background-color 0.14s ease, transform 0.1s ease',
  '&:hover': { background: 'color-mix(in srgb, black 8%, var(--primary-color, #3185dc))' },
  '&:active': { transform: 'translateY(1px)' },
  '&:focus-visible': { outline: `2px solid ${primary}`, outlineOffset: '2px' },
});

/** 调整中的状态条：一眼看出在调整，且带「完成」出口 */
export const adjustingBarClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  padding: '8px 10px',
  borderRadius: '9px',
  border: `1px solid color-mix(in srgb, ${primary} 35%, transparent)`,
  background: `color-mix(in srgb, ${primary} 8%, transparent)`,
  color: primary,
  fontSize: '12px',
  fontWeight: 600,
  ...boxSizing,
});

export const adjustingBarTextClass = css({ flex: 1, minWidth: 0 });

/** 状态条里的「完成」：次要但显眼，避免用户找不到出口 */
export const finishButtonClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '4px',
  height: '24px',
  padding: '0 10px',
  border: 0,
  borderRadius: '6px',
  background: primary,
  color: primaryForeground,
  cursor: 'pointer',
  fontFamily: 'inherit',
  fontSize: '12px',
  fontWeight: 600,
  ...boxSizing,
  '&:hover': { background: 'color-mix(in srgb, black 8%, var(--primary-color, #3185dc))' },
  '&:focus-visible': { outline: `2px solid ${primary}`, outlineOffset: '1px' },
});

/** 折叠区标题按钮（已隐藏组件）：点开才展开列表，默认收起省版面 */
export const collapseRowClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  width: '100%',
  padding: '0',
  border: 0,
  background: 'transparent',
  color: text,
  cursor: 'pointer',
  fontFamily: 'inherit',
  fontSize: '13px',
  textAlign: 'left',
  ...boxSizing,
});

export const collapseChevronClass = css({
  display: 'inline-flex',
  color: textDisabled,
  transition: 'transform 0.16s ease',
});

export const switchClass = css({
  position: 'relative',
  flexShrink: 0,
  width: '40px',
  height: '22px',
  padding: 0,
  border: 0,
  borderRadius: '999px',
  background: 'var(--border-color-strong, #d4d4d8)',
  cursor: 'pointer',
  transition: 'background-color 0.18s ease',
  '&:focus-visible': { outline: `2px solid ${primary}`, outlineOffset: '2px' },
});

export const switchOnClass = css({ background: primary });

export const switchKnobClass = css({
  position: 'absolute',
  top: '2px',
  left: '2px',
  width: '18px',
  height: '18px',
  borderRadius: '50%',
  background: '#fff',
  boxShadow: '0 1px 3px rgba(0, 0, 0, 0.2)',
  transition: 'transform 0.18s ease',
});

export const switchKnobOnClass = css({ transform: 'translateX(18px)' });

/** 接口 Mock 列表工具行（全选 + 已选计数） */
export const mockToolbarClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '8px',
  padding: '0 2px',
});

export const mockCheckboxLabelClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
  padding: 0,
  border: 0,
  background: 'transparent',
  fontFamily: 'inherit',
  fontSize: '12px',
  lineHeight: '18px',
  color: textSecondary,
  cursor: 'pointer',
  userSelect: 'none',
  transition: 'color 0.14s ease',
  '&:hover': { color: textStrong },
  '&:focus-visible': { outline: `2px solid ${primary}`, outlineOffset: '2px', borderRadius: '4px' },
  '&:disabled': { cursor: 'not-allowed', opacity: 0.5 },
});

export const mockCheckboxBoxClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '16px',
  height: '16px',
  flexShrink: 0,
  borderRadius: '5px',
  border: `1px solid var(--border-color-strong, #d4d4d8)`,
  background: surface,
  color: primaryForeground,
  boxSizing: 'border-box',
  transition: 'background-color 0.14s ease, border-color 0.14s ease',
});

export const mockCheckboxBoxCheckedClass = css({
  borderColor: primary,
  background: primary,
});

export const mockCheckboxBoxPartialClass = css({
  borderColor: `color-mix(in srgb, ${primary} 55%, ${border})`,
  background: `color-mix(in srgb, ${primary} 14%, ${surface})`,
  color: primary,
});

export const mockCountClass = css({
  fontSize: '11px',
  lineHeight: '16px',
  color: textDisabled,
});

/** 调整布局已开启时才出现的操作行 */
export const inlineActionsClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  paddingTop: '10px',
});

export const smallButtonClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '5px',
  height: '30px',
  padding: '0 10px',
  border: `1px solid ${border}`,
  borderRadius: '8px',
  background: surface,
  color: text,
  cursor: 'pointer',
  fontFamily: 'inherit',
  fontSize: '12px',
  ...boxSizing,
  transition: 'background-color 0.14s ease, border-color 0.14s ease',
  '&:hover': { background: hover, borderColor: 'var(--border-color-strong, #d4d4d8)' },
  '&:focus-visible': { outline: `2px solid ${primary}`, outlineOffset: '1px' },
  '&:disabled': { opacity: 0.4, cursor: 'not-allowed', background: surface },
});

export const activeHintClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '5px',
  marginLeft: 'auto',
  fontSize: '11.5px',
  color: primary,
});

export const hiddenListClass = css({ display: 'flex', flexDirection: 'column', gap: '4px' });

export const emptyClass = css({
  display: 'flex',
  alignItems: 'flex-start',
  gap: '7px',
  margin: 0,
  fontSize: '11.5px',
  lineHeight: '17px',
  color: textDisabled,
});

/** 页脚：保存状态 + Esc 提示 */
export const footerClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  padding: '10px 16px',
  borderTop: `1px solid ${borderLight}`,
  background: subtle,
  fontSize: '11.5px',
  lineHeight: '16px',
  color: textSecondary,
  flexShrink: 0,
});

export const statusDotClass = css({
  width: '6px',
  height: '6px',
  flexShrink: 0,
  borderRadius: '50%',
  background: success,
});

export const statusWarningDotClass = css({ background: warning });

export const footerHintClass = css({ marginLeft: 'auto', color: textDisabled });

export const kbdClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  height: '17px',
  padding: '0 4px',
  border: `1px solid ${border}`,
  borderRadius: '4px',
  background: surface,
  fontFamily: 'inherit',
  fontSize: '10.5px',
  color: textSecondary,
});
