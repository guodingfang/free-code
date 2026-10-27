import { css } from '@emotion/css';

/**
 * 「结构脚本」控件的样式。
 *
 * 这个组件住在 `@free-code/ui`，所以不能用 Tailwind（ui 不经过 editor / admin 的
 * Tailwind 扫描），全部用 Emotion + 语义 token（`var(--*)`，与 Themes 注入的变量同一套）。
 */

/** 控件本体：贴在宿主区块（列配置 / 图表数据）末尾，用顶部分隔线区分 */
export const panelClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '6px',
  marginTop: '12px',
  paddingTop: '12px',
  borderTop: '1px solid var(--border-color-light)',
});

export const headClass = css({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: '8px',
});

export const titleClass = css({
  fontSize: '12px',
  fontWeight: 500,
  color: 'var(--foreground-color-emphasis)',
});

/** 状态标签：EP 的 `.el-tag--small` 是未分层样式，用同元素的双类选择器（权重更高）压住尺寸 */
export const tagClass = css({
  '&.el-tag': {
    flexShrink: 0,
    height: '18px',
    padding: '0 6px',
    borderRadius: '999px',
    fontSize: '11px',
    lineHeight: '16px',
  },
});

export const statusTextClass = css({
  fontSize: '12px',
  lineHeight: '20px',
});

/** 启停开关：紧贴标题，与「已启用 / 已停用」标签组成一句可读的状态 */
export const switchWrapClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  flexShrink: 0,
});

export const toneOkClass = css({ color: 'var(--success-color)' });
export const toneWarnClass = css({ color: 'var(--warning-color)' });
export const toneMutedClass = css({ color: 'var(--foreground-color-secondary)' });

export const hintClass = css({
  fontSize: '11px',
  lineHeight: '16px',
  color: 'var(--foreground-color-secondary)',
});

export const actionsClass = css({
  display: 'flex',
  gap: '8px',
});

/* ===== 弹窗 ===== */

/**
 * 弹窗正文是一行两列：左编辑器、右上下文面板，二者共用一个确定高度。
 *
 * 高度必须显式给到这一行，不能靠内容撑开：
 * - 靠内容撑开时，面板会跟着内容长高，整行被顶出 `overflow: hidden` 的正文容器，
 *   ElScrollbar 的 wrap 永远没有可滚动空间；
 * - 反过来只写 `flex: 1` 又拿不到确定高度（Dialog 本身是靠 max-height 封顶的），
 *   弹窗会塌成一行。
 *
 * `100dvh - 235px` 与 Dialog 的 `max-height: calc(85dvh - 50px)` 同源：
 * 扣掉页头 / 页脚 / 正文上下 padding 的固定开销，弹窗始终贴着上限、行高也确定。
 */
export const dialogRowClass = css({
  display: 'flex',
  gap: '12px',
  height: 'calc(85dvh - 235px)',
  minHeight: 0,
  flexGrow: 1,
});

export const dialogLeftClass = css({
  display: 'flex',
  flex: 1,
  flexDirection: 'column',
  minWidth: 0,
  minHeight: 0,
});

export const dialogIntroClass = css({
  marginBottom: '8px',
  fontSize: '12px',
  lineHeight: '20px',
  color: 'var(--foreground-color-secondary)',
});

export const dialogIntroCodeClass = css({
  padding: '0 4px',
  borderRadius: '4px',
  background: 'var(--background-color-subtle)',
});

export const editorWrapClass = css({
  minHeight: 0,
  flex: 1,
});

/**
 * 右列只负责定位与宽度；ElScrollbar 用内联 `position: absolute; inset: 0` 钉在行高上
 * （EP 未分层的 `.el-scrollbar { position: relative }` 会压过 Emotion/Tailwind 的类）。
 */
export const rightPanelClass = css({
  position: 'relative',
  flexShrink: 0,
  width: '320px',
  borderLeft: '1px solid var(--border-color-light)',
  background: 'var(--background-color-subtle)',
});

export const scrollContentClass = css({
  padding: '0 16px 20px',
});

/** 右栏顶部标题区：图标徽标 + 标题 */
export const panelHeaderClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  paddingTop: '14px',
});

export const panelHeaderIconClass = css({
  display: 'inline-flex',
  flexShrink: 0,
  alignItems: 'center',
  justifyContent: 'center',
  width: '22px',
  height: '22px',
  borderRadius: '6px',
  background: 'color-mix(in srgb, var(--primary-color) 12%, transparent)',
  color: 'var(--primary-color)',
});

export const contextTitleClass = css({
  fontSize: '13px',
  fontWeight: 600,
  color: 'var(--foreground-color-emphasis)',
});

export const hintSpacingClass = css({
  marginTop: '4px',
});

/** 右栏的数据项按类型收进折叠面板：面板头紧凑、无底色，分隔线用 token */
export const collapseClass = css({
  marginTop: '12px',
  borderTop: '1px solid var(--border-color-light)',
  borderBottom: 'none',
  '--el-collapse-border-color': 'var(--border-color-light)',
  '& .el-collapse-item__header': {
    minHeight: '34px',
    lineHeight: '34px',
    padding: '0',
    fontSize: '12px',
    background: 'transparent',
  },
  '& .el-collapse-item__arrow': {
    flexShrink: 0,
    marginLeft: '6px',
    fontSize: '12px',
    color: 'var(--foreground-color-secondary)',
  },
  // 悬停 / 展开时标题与图标转主色，给可点击的行一点反馈
  '& .el-collapse-item__header:hover .structure-script-section-title, & .el-collapse-item__header:hover .structure-script-section-icon, & .el-collapse-item__header.is-active .structure-script-section-icon':
    {
      color: 'var(--primary-color)',
    },
  '& .el-collapse-item__wrap': {
    background: 'transparent',
  },
  '& .el-collapse-item__content': {
    paddingBottom: '12px',
    fontSize: '12px',
    lineHeight: '1.5',
  },
});

/** 折叠面板头：类型图标 + 标题 + 右侧计数（箭头由 EP 渲染在最右） */
export const collapseHeaderClass = css({
  display: 'flex',
  flex: 1,
  alignItems: 'center',
  gap: '6px',
  minWidth: 0,
});

export const collapseIconClass = css({
  display: 'inline-flex',
  flexShrink: 0,
  alignItems: 'center',
  justifyContent: 'center',
  color: 'var(--foreground-color-secondary)',
  transition: 'color 150ms',
});

export const collapseTitleClass = css({
  fontSize: '12px',
  fontWeight: 500,
  color: 'var(--foreground-color-emphasis)',
  whiteSpace: 'nowrap',
  transition: 'color 150ms',
});

/** 计数做成小胶囊：不抢标题，但比一行灰字更容易一眼扫到 */
export const collapseMetaClass = css({
  marginLeft: 'auto',
  padding: '0 6px',
  borderRadius: '999px',
  background: 'var(--background-color-white)',
  fontSize: '11px',
  lineHeight: '16px',
  color: 'var(--foreground-color-secondary)',
  whiteSpace: 'nowrap',
});

export const cardListClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '6px',
  marginTop: '8px',
});

/** 卡片沿用「页面接口」列表的语言：边框卡片 + hover 高亮 + 名称/说明两行 */
export const cardClass = css({
  position: 'relative',
  display: 'flex',
  width: '100%',
  cursor: 'pointer',
  flexDirection: 'column',
  gap: '2px',
  borderRadius: '8px',
  border: '1px solid var(--border-color-light)',
  background: 'var(--background-color-white)',
  padding: '6px 10px',
  textAlign: 'left',
  fontFamily: 'inherit',
  transition: 'border-color 150ms, background-color 150ms',
  ':hover': {
    borderColor: 'color-mix(in srgb, var(--primary-color) 45%, var(--border-color-light))',
    // 面板底色就是次级面，hover 不能再落到 subtle（会和背景糊在一起），改用主色淡染
    background: 'color-mix(in srgb, var(--primary-color) 5%, var(--background-color-white))',
  },
  '&:hover .structure-script-chip': {
    opacity: 1,
    transform: 'none',
  },
});

export const cardNameClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  paddingRight: '36px',
  fontSize: '13px',
  lineHeight: '18px',
  color: 'var(--foreground-color)',
});

export const truncateClass = css({
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});

export const cardMetaClass = css({
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
  fontSize: '11px',
  lineHeight: '16px',
  color: 'var(--foreground-color-secondary)',
});

/** 上下文对象的说明是成句的文字：允许换行，不截断 */
export const cardDescriptionClass = css({
  fontSize: '12px',
  lineHeight: '16px',
  color: 'var(--foreground-color-secondary)',
  overflowWrap: 'anywhere',
});

export const insertChipClass = css({
  pointerEvents: 'none',
  position: 'absolute',
  right: '8px',
  top: '8px',
  borderRadius: '999px',
  background: 'color-mix(in srgb, var(--primary-color) 10%, transparent)',
  padding: '2px 8px',
  fontSize: '11px',
  lineHeight: '16px',
  color: 'var(--primary-color)',
  opacity: 0,
  transform: 'translateX(3px)',
  transition: 'opacity 150ms, transform 150ms',
});

export const emptyHintClass = css({
  display: 'flex',
  alignItems: 'flex-start',
  gap: '6px',
  marginTop: '8px',
  borderRadius: '6px',
  border: '1px dashed var(--border-color-light)',
  background: 'var(--background-color-white)',
  padding: '6px 8px',
  fontSize: '11px',
  lineHeight: '16px',
  color: 'var(--foreground-color-secondary)',
  '& svg': {
    flexShrink: 0,
    marginTop: '2px',
  },
});

export const templateHintClass = css({
  marginTop: '6px',
  fontSize: '11px',
  lineHeight: '16px',
  color: 'var(--foreground-color-secondary)',
});

export const dialogStatusClass = css({
  marginTop: '8px',
  fontSize: '12px',
  lineHeight: '20px',
});

export const footerClass = css({
  display: 'flex',
  justifyContent: 'flex-end',
  gap: '8px',
});
