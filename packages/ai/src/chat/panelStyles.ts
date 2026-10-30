import { css } from '@emotion/css';

/**
 * 面板外壳样式：共享包不用 Tailwind，颜色走运行时 CSS 变量（由编辑器 / admin 的 token 注入）。
 * vue-element-plus-x 的规则带 `data-v-*` 作用域，覆盖内部节点统一用 `&&` 抬权重，不靠加载顺序。
 */
const surface = 'var(--background-color, var(--el-bg-color, #ffffff))';
const subtle = 'var(--background-color-subtle, var(--el-fill-color-light, #f4f4f5))';
const hover = 'var(--background-color-hover, rgba(0, 0, 0, 0.05))';
const active = 'var(--background-color-active, rgba(0, 0, 0, 0.08))';
const border = 'var(--border-color-light, var(--el-border-color-light, #ececee))';
const textPrimary = 'var(--foreground-color, var(--el-text-color-regular, #3f3f46))';
const textSecondary = 'var(--foreground-color-secondary, var(--el-text-color-secondary, #71717a))';
const primary = 'var(--primary-color, var(--el-color-primary, #3185dc))';

export const panelCss = css({
  display: 'flex',
  height: '100%',
  minHeight: 0,
  overflow: 'hidden',
  background: surface,
});

export const railCss = css({
  display: 'flex',
  flexDirection: 'column',
  flexShrink: 0,
  width: 224,
  minHeight: 0,
  borderRight: `1px solid ${border}`,
  background: subtle,
  overflow: 'hidden',
});

/** 收起后的窄条：只留展开按钮，避免整块历史栏从布局里消失导致聊天区跳动 */
export const railCollapsedCss = css({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  flexShrink: 0,
  width: 40,
  paddingTop: 12,
  borderRight: `1px solid ${border}`,
  background: subtle,
});

export const railHeaderCss = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 8,
  flexShrink: 0,
  padding: '14px 10px 6px 14px',
});

export const railTitleCss = css({
  fontSize: 12,
  fontWeight: 600,
  letterSpacing: '0.04em',
  color: textSecondary,
  whiteSpace: 'nowrap',
});

export const railActionsCss = css({
  display: 'flex',
  alignItems: 'center',
  gap: 2,
});

export const iconButtonCss = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 26,
  height: 26,
  padding: 0,
  border: 'none',
  borderRadius: 6,
  background: 'transparent',
  color: textSecondary,
  cursor: 'pointer',
  transition: 'background-color 0.15s ease, color 0.15s ease',
  '&:hover': {
    color: textPrimary,
    background: hover,
  },
  '&:focus-visible': {
    outline: 'none',
    boxShadow: 'var(--shadow-focus, 0 0 0 3px rgba(49, 133, 220, 0.25))',
  },
  '& svg': {
    width: 15,
    height: 15,
  },
});

export const listWrapCss = css({
  flex: 1,
  minHeight: 0,
  overflow: 'hidden',
  padding: '0 8px 10px',
  boxSizing: 'border-box',
});

export const listEmptyCss = css({
  padding: '16px 6px',
  fontSize: 12,
  lineHeight: '18px',
  color: textSecondary,
});

export const listLoadingCss = css({
  padding: '8px 6px',
  fontSize: 12,
  lineHeight: '18px',
  color: textSecondary,
});

/**
 * Conversations 把宽高、白底、内边距和吸顶标题底色写成内联样式（类选择器赢不过），
 * 只能原样再传一次 `style` 改回栏位口径。
 */
export const conversationsStyle = {
  width: '100%',
  height: '100%',
  padding: 0,
  borderRadius: 0,
  backgroundColor: subtle,
};

/** Conversations 自带卡片式皮肤（大 padding、右侧外边距、白底吸顶标题、投影），放进弹框侧栏会挤且割裂，这里换成栏位风格 */
export const conversationsCss = css({
  '&&.elx-conversations': {
    width: '100%',
    height: '100%',
    boxShadow: 'none',
    background: 'transparent',
  },
  '&& .elx-conversations__group .elx-conversations__group-title': {
    width: '100%',
    padding: '10px 10px 4px',
    marginBottom: 2,
    borderRadius: 0,
    fontSize: 11,
    lineHeight: '16px',
    fontWeight: 500,
    letterSpacing: '0.04em',
    color: textSecondary,
    background: subtle,
  },
  // 分组标题吸顶 z-index:20，ElScrollbar 滚动条只有 z-index:1 且贴右侧 6px，会被标题整条盖住；
  // 把滚动条抬到 30，叠在标题右边缘上。
  '&& .elx-conversations__scrollbar .el-scrollbar__bar': {
    zIndex: 30,
  },
  '&& .elx-conversations-item': {
    padding: '7px 10px',
    marginRight: 0,
    borderRadius: 8,
    transition: 'background-color 0.15s ease',
  },
  '&& .elx-conversations-item + .elx-conversations-item': {
    marginTop: 2,
  },
  '&& .elx-conversations-item:hover, && .elx-conversations-item.elx-conversations-item--hovered, && .elx-conversations-item.elx-conversations-item--menu-opened':
    {
      background: hover,
    },
  '&& .elx-conversations-item.elx-conversations-item--active': {
    background: active,
  },
  // 超长标题用省略号收尾（组件自带的渐变遮罩只在设了 labelMaxWidth 时生效）
  '&& .elx-conversations-item__content .elx-conversations-item__label': {
    flex: '1 1 auto',
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    fontSize: 13,
    lineHeight: '20px',
    color: textPrimary,
    maskImage: 'none',
    WebkitMaskImage: 'none',
  },
  '&& .elx-conversations-item.elx-conversations-item--active .elx-conversations-item__label': {
    color: primary,
    fontWeight: 500,
  },
  '&& .elx-conversations-item__content .elx-conversations-dropdown-more-icon': {
    display: 'flex',
    alignItems: 'center',
    fontSize: 14,
    padding: 2,
    color: textSecondary,
  },
  '&& .elx-conversations-item__content .elx-conversations-dropdown-more-icon:hover': {
    background: active,
  },
  '&& .elx-conversations__load-more': {
    width: '100%',
    padding: '6px 0',
    fontSize: 12,
    color: textSecondary,
    background: 'transparent',
  },
});

export const mainCss = css({
  flex: 1,
  minWidth: 0,
  minHeight: 0,
  display: 'flex',
  flexDirection: 'column',
});
