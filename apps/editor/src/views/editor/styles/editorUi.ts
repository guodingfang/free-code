import { css } from '@emotion/css';

/**
 * 编辑器界面统一的视觉层。
 *
 * 口径与 Header / 页面体检保持一致：
 * - 只用语义 token（--foreground-* / --background-* / --border-* / --primary-color），不写死颜色；
 * - 标题 13px/600、辅助信息 12px、标签 11–12px 次要色；
 * - 按钮与条目圆角 6–8px，面板圆角 9–12px，悬浮用浅底 + 轻微描边，不做大色块；
 * - 所有可点元素都有 hover / active / focus-visible 三态。
 *
 * 面板内的 Element Plus 组件（tabs / collapse / tree / form / descriptions）由
 * `editorSurfaceClass` 统一收敛，避免每个文件各写一份覆盖样式。
 */

// ==================== 文案 ====================

export const hintTextClass = css({
  fontSize: '12px',
  lineHeight: 1.6,
  color: 'var(--foreground-color-secondary)',
});

// ==================== 组件库条目 ====================

/** 组件库方块：图标 + 名称，悬浮轻微上浮 */
export const tileClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  width: '100%',
  height: '34px',
  padding: '0 9px',
  border: '1px solid var(--border-color-light)',
  borderRadius: '8px',
  background: 'var(--background-color-white)',
  fontFamily: 'inherit',
  fontSize: '12px',
  lineHeight: '16px',
  color: 'var(--foreground-color)',
  textAlign: 'left',
  cursor: 'grab',
  overflow: 'hidden',
  transition: 'border-color .15s, background-color .15s, box-shadow .15s, transform .15s',
  '&:hover': {
    borderColor: 'color-mix(in srgb, var(--primary-color) 45%, var(--border-color-light))',
    background: 'var(--background-color-subtle)',
    boxShadow: 'var(--shadow-sm)',
    transform: 'translateY(-1px)',
  },
  '&:hover .el-tile-icon': {
    background: 'color-mix(in srgb, var(--primary-color) 12%, transparent)',
    color: 'var(--primary-color)',
  },
  '&:active': {
    transform: 'translateY(0)',
    cursor: 'grabbing',
  },
  '&:focus-visible': {
    outline: '2px solid var(--el-color-primary-light-5)',
    outlineOffset: '1px',
  },
  '&:disabled': {
    opacity: '.45',
    boxShadow: 'none',
    cursor: 'not-allowed',
    transform: 'none',
  },
});

/** 条目里的图标胶囊：统一 22px，hover 时跟随主题色 */
export const tileIconClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
  width: '22px',
  height: '22px',
  borderRadius: '6px',
  background: 'var(--background-color-subtle)',
  color: 'var(--foreground-color-secondary)',
  transition: 'background-color .15s, color .15s',
});

export const tileLabelClass = css({
  minWidth: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});

// ==================== 左侧图标栏 ====================

export const leftRailClass = css({
  height: '100%',
  // 一律用直接子代选择器：嵌套的二级 Tabs（如组件库的基础/组合/业务）不能被左栏样式命中
  '> .el-tabs__header.is-left': {
    marginRight: 0,
    borderRight: '1px solid var(--border-color-light)',
    background: 'var(--background-color-subtle)',
  },
  '> .el-tabs__header.is-left > .el-tabs__nav-wrap::after': {
    width: 0,
  },
  '> .el-tabs__header.is-left > .el-tabs__nav-wrap > .el-tabs__nav-scroll': {
    padding: '6px 0',
  },
  '> .el-tabs__header.is-left > .el-tabs__nav-wrap > .el-tabs__nav-scroll > .el-tabs__nav': {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '2px',
    width: '100%',
  },
  '> .el-tabs__header .el-tabs__active-bar': {
    display: 'none',
  },
  '.el-tabs__item.is-left': {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '40px',
    height: '40px',
    margin: 0,
    padding: 0,
    borderRadius: '16px 0 0 16px',
    color: 'var(--foreground-color-secondary)',
    transition: 'background-color .15s, color .15s, box-shadow .15s',
  },
  '.el-tabs__item.is-left:hover': {
    background: 'var(--background-color-hover)',
    color: 'var(--foreground-color)',
  },
  '.el-tabs__item.is-left.is-active': {
    background: 'var(--background-color-white)',
    color: 'var(--primary-color)',
    boxShadow: '0 1px 2px rgba(0, 0, 0, .08)',
  },
  '.el-tabs__item.is-left.is-active:hover': {
    color: 'var(--primary-color)',
  },
  '> .el-tabs__content': {
    overflow: 'hidden',
    background: 'var(--background-color)',
  },
  '> .el-tabs__content > .el-tab-pane': {
    height: '100%',
  },
});

// ==================== 右侧面板页签 ====================

/** 右侧面板顶部用分段控件，替代默认下划线页签，读起来更接近 Header 的控件 */
export const panelTabsClass = css({
  height: '100%',
  display: 'flex',
  flexDirection: 'column',
  '> .el-tabs__header': {
    flexShrink: 0,
    margin: 0,
    padding: '8px 10px',
    borderBottom: '1px solid var(--border-color-light)',
  },
  '> .el-tabs__header > .el-tabs__nav-wrap::after': {
    display: 'none',
  },
  '> .el-tabs__header > .el-tabs__nav-wrap > .el-tabs__nav-scroll': {
    display: 'flex',
  },
  '> .el-tabs__header > .el-tabs__nav-wrap > .el-tabs__nav-scroll > .el-tabs__nav': {
    margin: '0 auto',
    padding: '3px',
    gap: '2px',
    border: '1px solid var(--border-color-light)',
    borderRadius: '9px',
    background: 'var(--background-color-subtle)',
  },
  '> .el-tabs__header .el-tabs__active-bar': {
    display: 'none',
  },
  '> .el-tabs__header .el-tabs__item': {
    height: '28px',
    padding: '0 14px',
    borderRadius: '7px',
    fontSize: '12px',
    color: 'var(--foreground-color-secondary)',
    transition: 'background-color .15s, color .15s, box-shadow .15s',
  },
  // Element Plus 会把首尾页签的贴边 padding 清零（:nth-child(2) / :last-child），
  // 在分段控件里会让左右内边距不对称；这里用更高优先级恢复。
  '> .el-tabs__header > .el-tabs__nav-wrap > .el-tabs__nav-scroll > .el-tabs__nav > .el-tabs__item:nth-child(2)': {
    paddingLeft: '14px',
  },
  '> .el-tabs__header > .el-tabs__nav-wrap > .el-tabs__nav-scroll > .el-tabs__nav > .el-tabs__item:last-child': {
    paddingRight: '14px',
  },
  '> .el-tabs__header .el-tabs__item:hover': {
    color: 'var(--foreground-color)',
  },
  '> .el-tabs__header .el-tabs__item.is-active': {
    background: 'var(--background-color-white)',
    color: 'var(--foreground-color-emphasis)',
    fontWeight: 600,
    boxShadow: '0 1px 2px rgba(0, 0, 0, .12)',
  },
  '> .el-tabs__content': {
    flex: 1,
    minHeight: 0,
    overflow: 'hidden',
  },
  '> .el-tabs__content > .el-tab-pane': {
    height: '100%',
  },
});

/** 面板内嵌的二级页签（如组件库的基础/组合/业务）：紧凑分段样式 */
export const segmentTabsClass = css({
  flexShrink: 0,
  '> .el-tabs__header': {
    margin: 0,
    padding: '8px 12px 6px',
    borderBottom: '1px solid var(--border-color-light)',
  },
  '> .el-tabs__header > .el-tabs__nav-wrap::after': {
    display: 'none',
  },
  '> .el-tabs__header > .el-tabs__nav-wrap > .el-tabs__nav-scroll': {
    display: 'flex',
  },
  '> .el-tabs__header > .el-tabs__nav-wrap > .el-tabs__nav-scroll > .el-tabs__nav': {
    margin: '0 auto',
    padding: '2px',
    gap: '2px',
    border: '1px solid var(--border-color-light)',
    borderRadius: '8px',
    background: 'var(--background-color-subtle)',
  },
  '> .el-tabs__header .el-tabs__active-bar': {
    display: 'none',
  },
  '> .el-tabs__header .el-tabs__item': {
    height: '26px',
    padding: '0 12px',
    borderRadius: '6px',
    fontSize: '12px',
    color: 'var(--foreground-color-secondary)',
    transition: 'background-color .15s, color .15s, box-shadow .15s',
  },
  // 同上：恢复首尾页签被 Element Plus 清零的左右内边距
  '> .el-tabs__header > .el-tabs__nav-wrap > .el-tabs__nav-scroll > .el-tabs__nav > .el-tabs__item:nth-child(2)': {
    paddingLeft: '12px',
  },
  '> .el-tabs__header > .el-tabs__nav-wrap > .el-tabs__nav-scroll > .el-tabs__nav > .el-tabs__item:last-child': {
    paddingRight: '12px',
  },
  '> .el-tabs__header .el-tabs__item:hover': {
    color: 'var(--foreground-color)',
  },
  '> .el-tabs__header .el-tabs__item.is-active': {
    background: 'var(--background-color-white)',
    color: 'var(--foreground-color-emphasis)',
    fontWeight: 600,
    boxShadow: '0 1px 2px rgba(0, 0, 0, .12)',
  },
  '> .el-tabs__content': {
    flex: 1,
    minHeight: 0,
    overflow: 'hidden',
  },
  '> .el-tabs__content > .el-tab-pane': {
    height: '100%',
  },
});

// ==================== 面板内 Element Plus 口径 ====================

/**
 * 挂在编辑器根节点上的作用域样式。
 * 只收敛「面板里反复出现、默认样式又和 Header 不搭」的组件，不做全量重置。
 */
export const editorSurfaceClass = css({
  background: 'var(--background-color)',
  color: 'var(--foreground-color)',

  // 页签
  '.el-tabs__item': {
    fontSize: '12px',
    color: 'var(--foreground-color-secondary)',
    transition: 'color .15s, background-color .15s',
  },
  '.el-tabs__item.is-active': {
    color: 'var(--foreground-color-emphasis)',
  },
  '.el-tabs__nav-wrap::after': {
    backgroundColor: 'var(--border-color-light)',
  },

  // 折叠面板
  '.el-collapse': {
    borderTop: 'none',
    borderBottom: 'none',
  },
  '.el-collapse-item__header': {
    height: '36px',
    padding: '0 12px',
    borderBottom: '1px solid var(--border-color-light)',
    background: 'transparent',
    fontSize: '12px',
    fontWeight: 600,
    letterSpacing: '.02em',
    color: 'var(--foreground-color-secondary)',
  },
  '.el-collapse-item__header:hover': {
    color: 'var(--foreground-color)',
  },
  '.el-collapse-item__arrow': {
    color: 'var(--foreground-color-secondary)',
  },
  '.el-collapse-item__wrap': {
    borderBottom: 'none',
    background: 'transparent',
  },
  '.el-collapse-item__content': {
    paddingBottom: '12px',
    fontSize: '12px',
  },

  // 页面大纲树
  '.el-tree': {
    background: 'transparent',
    color: 'var(--foreground-color)',
  },
  '.el-tree-node__content': {
    height: '32px',
    borderRadius: '6px',
    paddingRight: '6px',
  },
  '.el-tree-node__content:hover': {
    background: 'var(--background-color-hover)',
  },
  '.el-tree-node.is-current > .el-tree-node__content': {
    background: 'color-mix(in srgb, var(--primary-color) 12%, transparent)',
    color: 'var(--foreground-color-emphasis)',
  },
  '.el-tree-node:focus > .el-tree-node__content': {
    background: 'var(--background-color-hover)',
  },

  // 表单
  '.el-form-item': {
    marginBottom: '12px',
  },
  '.el-form-item__label': {
    fontSize: '12px',
    fontWeight: 400,
    color: 'var(--foreground-color-secondary)',
  },

  // 只读信息
  '.el-descriptions__label': {
    fontSize: '12px',
    fontWeight: 400,
    color: 'var(--foreground-color-secondary)',
  },
  '.el-descriptions__content': {
    fontSize: '12px',
    color: 'var(--foreground-color)',
  },

  // 通用按钮圆角
  '.el-button': {
    borderRadius: '6px',
  },
});
