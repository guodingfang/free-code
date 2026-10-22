import { css } from '@emotion/css';

/**
 * 右侧属性面板的共享骨架样式（三个面板：节点属性 / 总览详情 / 字段映射）。
 * 所有尺寸与颜色走 token，深浅色与主题色切换无需再做单独覆盖。
 */

export const panel = css({
  width: '304px',
  flexShrink: '0',
  display: 'flex',
  flexDirection: 'column',
  minHeight: '0',
  borderLeft: '1px solid var(--border-color-light)',
  background: 'var(--background-color-white)',
  fontSize: '13px',
  color: 'var(--foreground-color)',
});

/** 面板头：固定在顶部，内容滚动时标题不跟着跑 */
export const panelHeader = css({
  flex: '0 0 auto',
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  minHeight: '48px',
  padding: '10px 14px',
  borderBottom: '1px solid var(--border-color-light)',
});

export const headerIcon = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '26px',
  height: '26px',
  flexShrink: '0',
  borderRadius: '7px',
  background: 'var(--background-color-subtle)',
  color: 'var(--foreground-color-secondary)',
});

export const headerTitle = css({
  flex: '1',
  minWidth: '0',
  fontSize: '13px',
  fontWeight: 600,
  color: 'var(--foreground-color-emphasis)',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});

/** 面板头右侧的小标记（节点类型 / 只读） */
export const typeTag = css({
  flexShrink: '0',
  padding: '0 6px',
  borderRadius: '4px',
  background: 'var(--background-color-subtle)',
  fontSize: '10.5px',
  lineHeight: '17px',
  color: 'var(--foreground-color-secondary)',
});

export const panelBody = css({
  flex: '1 1 auto',
  minHeight: '0',
  overflowY: 'auto',
  padding: '12px 14px 20px',
  scrollbarWidth: 'thin',
});

/** 分组标题（带可选前置图标，图标由调用方放进插槽） */
export const sectionTitle = css({
  display: 'flex',
  alignItems: 'center',
  gap: '4px',
  margin: '14px 0 8px',
  fontSize: '11px',
  fontWeight: 600,
  letterSpacing: '.02em',
  color: 'var(--foreground-color-secondary)',
  '&:first-child': { marginTop: 0 },
});

/** 只读信息组：边框卡片 + 行间细分隔线 */
export const cardBox = css({
  overflow: 'hidden',
  border: '1px solid var(--border-color-light)',
  borderRadius: '8px',
  background: 'var(--background-color-white)',
});

export const infoRow = css({
  display: 'flex',
  alignItems: 'flex-start',
  gap: '10px',
  padding: '7px 10px',
  fontSize: '12px',
  lineHeight: '18px',
  borderTop: '1px solid var(--border-color-light)',
  '&:first-child': { borderTop: 'none' },
});

export const infoKey = css({
  width: '64px',
  flexShrink: '0',
  color: 'var(--foreground-color-secondary)',
});

export const infoValue = css({
  flex: '1',
  minWidth: '0',
  color: 'var(--foreground-color)',
  wordBreak: 'break-all',
});

/** 关系行：默认静态；可点击时叠加 relationClickable */
export const relationRow = css({
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  width: '100%',
  marginBottom: '6px',
  padding: '6px 8px',
  border: '1px solid var(--border-color-light)',
  borderRadius: '7px',
  background: 'var(--background-color-white)',
  fontSize: '12px',
  color: 'var(--foreground-color)',
  boxSizing: 'border-box',
});

export const relationClickable = css({
  fontFamily: 'inherit',
  textAlign: 'left',
  cursor: 'pointer',
  transition: 'background-color .15s, border-color .15s',
  '&:hover': {
    background: 'var(--background-color-hover)',
    borderColor: 'var(--border-color-strong)',
  },
  '&:focus-visible': { outline: '2px solid var(--border-color-focus)', outlineOffset: '1px' },
});

export const relationName = css({
  flex: '1',
  minWidth: '0',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});

export const relationSub = css({
  flexShrink: '0',
  maxWidth: '96px',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  fontSize: '11px',
  color: 'var(--foreground-color-secondary)',
});

/** 关系种类胶囊（颜色由内联 style 注入） */
export const kindPill = css({
  display: 'inline-flex',
  alignItems: 'center',
  flexShrink: '0',
  padding: '0 6px',
  borderRadius: '4px',
  fontSize: '10.5px',
  lineHeight: '17px',
  fontWeight: 500,
  whiteSpace: 'nowrap',
});

export const hint = css({
  fontSize: '12px',
  lineHeight: 1.65,
  color: 'var(--foreground-color-secondary)',
});

/** EP 表单在窄面板里的密度：label 上置、行距收紧 */
export const formClass = css({
  '& .el-form-item': { marginBottom: '14px' },
  '& .el-form-item:last-child': { marginBottom: '0' },
  '& .el-form-item__label': {
    padding: 0,
    marginBottom: '4px',
    fontSize: '12px',
    lineHeight: '18px',
    color: 'var(--foreground-color-secondary)',
  },
});
