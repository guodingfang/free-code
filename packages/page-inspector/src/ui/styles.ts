import { css } from '@emotion/css';

/** 弹框外壳：头部底边线（滚动条的占位由 Dialog 的滚动容器自己负责） */
export const dialogClass = css({
  '.el-dialog__header': {
    paddingBottom: '16px',
    marginRight: 0,
    borderBottom: '1px solid var(--border-color-light)',
  },
});

export const headerWrapClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '12px',
  // 让开右上角的关闭按钮
  paddingRight: '32px',
  minWidth: 0,
});

export const headerIconClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '38px',
  height: '38px',
  flexShrink: 0,
  borderRadius: '11px',
  color: '#fff',
  background: 'linear-gradient(135deg, var(--primary-color), var(--el-color-primary-light-3))',
  boxShadow: '0 4px 12px var(--el-color-primary-light-8)',
});

export const headerTextClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '3px',
  minWidth: 0,
});

export const headerTitleLineClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
});

export const headerTitleClass = css({
  fontSize: '17px',
  fontWeight: 600,
  lineHeight: '23px',
  letterSpacing: '0.2px',
  color: 'var(--foreground-color-emphasis)',
});

export const headerPageClass = css({
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  maxWidth: '460px',
  fontSize: '12px',
  lineHeight: '16px',
  color: 'var(--foreground-color-secondary)',
});

/** 正文：左右各留 2px，滚动条槽位由 Dialog 的滚动容器自己留 */
export const bodyClass = css({
  padding: '0 2px 8px',
});

export const contentClass = css({
  paddingTop: '2px',
});

// ==================== 健康徽标 ====================

const healthBadgeBase = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '5px',
  height: '22px',
  padding: '0 9px',
  borderRadius: '11px',
  fontSize: '12px',
  fontWeight: 600,
});

export const healthGoodClass = css([
  healthBadgeBase,
  {
    color: 'var(--success-color)',
    background: 'var(--el-color-success-light-9)',
  },
]);

export const healthWarningClass = css([
  healthBadgeBase,
  {
    color: 'var(--warning-color)',
    background: 'var(--el-color-warning-light-9)',
  },
]);

export const healthErrorClass = css([
  healthBadgeBase,
  {
    color: 'var(--danger-color)',
    background: 'var(--el-color-danger-light-9)',
  },
]);

// ==================== 页签栏 ====================

/** 吸顶：正文滚动时页签始终在手边 */
export const navWrapClass = css({
  position: 'sticky',
  top: 0,
  zIndex: 3,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '16px',
  padding: '12px 0',
  background: 'var(--background-color)',
});

/** 分段控件外壳 */
export const navClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '2px',
  padding: '3px',
  borderRadius: '10px',
  border: '1px solid var(--border-color-light)',
  background: 'var(--background-color-subtle)',
});

export const navItemClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
  height: '28px',
  padding: '0 11px',
  border: 'none',
  borderRadius: '7px',
  background: 'transparent',
  fontFamily: 'inherit',
  fontSize: '12px',
  fontWeight: 500,
  color: 'var(--foreground-color-secondary)',
  whiteSpace: 'nowrap',
  cursor: 'pointer',
  transition: 'background-color .15s, color .15s',
  '&:hover': {
    color: 'var(--foreground-color-emphasis)',
    background: 'var(--background-color-hover)',
  },
});

export const navItemActiveClass = css({
  color: 'var(--primary-color)',
  background: 'var(--el-color-primary-light-8)',
  fontWeight: 600,
  boxShadow: 'inset 0 0 0 1px var(--el-color-primary-light-7)',
  '&:hover': {
    color: 'var(--primary-color)',
    background: 'var(--el-color-primary-light-8)',
  },
});

export const navBadgeClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  minWidth: '17px',
  height: '17px',
  padding: '0 5px',
  borderRadius: '9px',
  fontSize: '11px',
  fontWeight: 600,
  lineHeight: 1,
  color: 'var(--foreground-color-secondary)',
  background: 'var(--background-color-emphasis)',
  fontVariantNumeric: 'tabular-nums',
});

export const navBadgeAlertClass = css({
  color: 'var(--danger-color)',
  background: 'var(--el-color-danger-light-9)',
});

/** 页签栏右侧的页面规模摘要 */
export const navMetaClass = css({
  flexShrink: 0,
  fontSize: '11px',
  color: 'var(--foreground-color-secondary)',
  fontVariantNumeric: 'tabular-nums',
  '@media (max-width: 720px)': { display: 'none' },
});

// ==================== 通用区块 ====================

export const sectionClass = css({
  marginBottom: '20px',
  ':last-child': { marginBottom: 0 },
});

export const sectionTitleClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  marginBottom: '10px',
  fontSize: '13px',
  fontWeight: 600,
  color: 'var(--foreground-color-emphasis)',
});

/** 区块标题右侧的补充说明（数量 / 类型数等） */
export const sectionTitleMetaClass = css({
  marginLeft: 'auto',
  overflow: 'hidden',
  fontSize: '11px',
  fontWeight: 400,
  color: 'var(--foreground-color-secondary)',
  whiteSpace: 'nowrap',
  textOverflow: 'ellipsis',
});

export const sectionHintClass = css({
  margin: '0 0 14px',
  fontSize: '12px',
  lineHeight: '20px',
  color: 'var(--foreground-color-secondary)',
});

export const emptyClass = css({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '6px',
  padding: '42px 24px',
  textAlign: 'center',
  color: 'var(--foreground-color-secondary)',
});

export const emptyIconClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '40px',
  height: '40px',
  marginBottom: '2px',
  borderRadius: '50%',
  color: 'var(--primary-color)',
  background: 'var(--el-color-primary-light-9)',
});

export const emptyTitleClass = css({
  fontSize: '13px',
  fontWeight: 600,
  color: 'var(--foreground-color-emphasis)',
});

export const emptyDescClass = css({
  maxWidth: '420px',
  fontSize: '12px',
  lineHeight: '20px',
});

// ==================== 概览 ====================

/** 九个指标刚好铺成 3 × 3 */
export const metricGridClass = css({
  display: 'grid',
  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
  gap: '10px',
  '@media (max-width: 720px)': {
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  },
});

export const metricCardClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '10px',
  minWidth: 0,
  padding: '10px 12px',
  borderRadius: '10px',
  border: '1px solid var(--border-color-light)',
  background: 'var(--background-color-white)',
  transition: 'border-color .15s',
  '&:hover': {
    borderColor: 'var(--el-color-primary-light-7)',
  },
});

/** 指标图标：淡主色底 + 主色描线，与弹框头部图标同一套语言 */
export const metricIconClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '30px',
  height: '30px',
  flexShrink: 0,
  borderRadius: '9px',
  color: 'var(--primary-color)',
  background: 'var(--el-color-primary-light-9)',
});

export const metricBodyClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '1px',
  minWidth: 0,
});

export const metricValueLineClass = css({
  display: 'flex',
  alignItems: 'baseline',
  gap: '6px',
  minWidth: 0,
});

/** 展示字号用比例数字：tabular-nums 会让每个数字都占 「0」 的宽度，看起来发松 */
export const metricValueClass = css({
  fontSize: '20px',
  fontWeight: 600,
  lineHeight: '24px',
  color: 'var(--foreground-color-emphasis)',
});

export const metricLabelClass = css({
  overflow: 'hidden',
  fontSize: '12px',
  lineHeight: '16px',
  color: 'var(--foreground-color-secondary)',
  whiteSpace: 'nowrap',
  textOverflow: 'ellipsis',
});

export const metricExtraClass = css({
  overflow: 'hidden',
  fontSize: '11px',
  lineHeight: '16px',
  color: 'var(--foreground-color-secondary)',
  whiteSpace: 'nowrap',
  textOverflow: 'ellipsis',
});

/** 组件构成：按类型铺成图标卡片，比整条满宽进度条更容易扫读 */
export const typeGridClass = css({
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
  gap: '8px',
});

export const typeTileClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '6px',
  minWidth: 0,
  padding: '9px 11px',
  borderRadius: '10px',
  border: '1px solid var(--border-color-light)',
  background: 'var(--background-color-white)',
  transition: 'border-color .15s',
  '&:hover': {
    borderColor: 'var(--el-color-primary-light-7)',
  },
});

export const typeTileHeadClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  minWidth: 0,
});

export const typeTileIconClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '24px',
  height: '24px',
  flexShrink: 0,
  borderRadius: '7px',
  color: 'var(--primary-color)',
  background: 'var(--el-color-primary-light-9)',
});

export const typeTileCountClass = css({
  marginLeft: 'auto',
  flexShrink: 0,
  fontSize: '17px',
  fontWeight: 600,
  lineHeight: '22px',
  color: 'var(--foreground-color-emphasis)',
});

export const typeTileLabelClass = css({
  overflow: 'hidden',
  fontSize: '12px',
  fontWeight: 600,
  lineHeight: '17px',
  color: 'var(--foreground-color)',
  whiteSpace: 'nowrap',
  textOverflow: 'ellipsis',
});

export const typeTileMetaClass = css({
  display: 'flex',
  alignItems: 'baseline',
  gap: '6px',
  minWidth: 0,
  fontSize: '11px',
  lineHeight: '15px',
  color: 'var(--foreground-color-secondary)',
});

export const typeTileTypeClass = css({
  overflow: 'hidden',
  fontFamily: 'var(--font-family-mono)',
  whiteSpace: 'nowrap',
  textOverflow: 'ellipsis',
});

export const typeTileShareClass = css({
  marginLeft: 'auto',
  flexShrink: 0,
  fontVariantNumeric: 'tabular-nums',
});

/** 结构与数据：一块浅面底板 + 三列定义行，用发丝线分行 */
export const detailPanelClass = css({
  display: 'grid',
  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
  columnGap: '20px',
  padding: '2px 14px',
  borderRadius: '10px',
  border: '1px solid var(--border-color-light)',
  background: 'var(--background-color-subtle)',
  '@media (max-width: 820px)': {
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  },
  '@media (max-width: 560px)': {
    gridTemplateColumns: '1fr',
  },
});

export const detailRowClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  minWidth: 0,
  minHeight: '34px',
  padding: '7px 0',
  borderBottom: '1px solid var(--border-color-light)',
  // 三列时最后一行（末三个）不画分隔线
  ':nth-last-child(-n + 3)': {
    borderBottom: 'none',
  },
  '@media (max-width: 820px)': {
    ':nth-last-child(-n + 3)': {
      borderBottom: '1px solid var(--border-color-light)',
    },
    ':nth-last-child(-n + 2)': {
      borderBottom: 'none',
    },
  },
  '@media (max-width: 560px)': {
    ':nth-last-child(-n + 2)': {
      borderBottom: '1px solid var(--border-color-light)',
    },
    ':last-child': {
      borderBottom: 'none',
    },
  },
});

export const detailIconClass = css({
  display: 'flex',
  alignItems: 'center',
  flexShrink: 0,
  color: 'var(--foreground-color-secondary)',
});

export const detailLabelClass = css({
  overflow: 'hidden',
  fontSize: '12px',
  color: 'var(--foreground-color-secondary)',
  whiteSpace: 'nowrap',
  textOverflow: 'ellipsis',
});

export const detailValueClass = css({
  overflow: 'hidden',
  marginLeft: 'auto',
  fontSize: '12px',
  fontWeight: 500,
  color: 'var(--foreground-color)',
  textAlign: 'right',
  whiteSpace: 'nowrap',
  textOverflow: 'ellipsis',
});

export const monoClass = css({
  fontFamily: 'var(--font-family-mono)',
  fontSize: '11px',
});

// ==================== 依赖 ====================

export const groupClass = css({
  marginBottom: '18px',
  ':last-child': { marginBottom: 0 },
});

export const groupHeaderClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  marginBottom: '8px',
});

export const groupTitleClass = css({
  fontSize: '13px',
  fontWeight: 600,
  color: 'var(--foreground-color-emphasis)',
});

export const groupCountClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  minWidth: '20px',
  height: '18px',
  padding: '0 6px',
  borderRadius: '9px',
  fontSize: '11px',
  fontWeight: 600,
  color: 'var(--foreground-color-secondary)',
  background: 'var(--background-color-emphasis)',
});

export const groupUnusedClass = css({
  fontSize: '11px',
  color: 'var(--warning-color)',
});

export const groupEmptyClass = css({
  padding: '10px 12px',
  borderRadius: '8px',
  border: '1px dashed var(--border-color-light)',
  fontSize: '12px',
  color: 'var(--foreground-color-secondary)',
});

export const depListClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '8px',
});

export const depItemClass = css({
  padding: '10px 12px',
  borderRadius: '8px',
  border: '1px solid var(--border-color-light)',
  background: 'var(--background-color-white)',
});

export const depHeadClass = css({
  display: 'flex',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: '6px',
});

export const depNameClass = css({
  fontSize: '12px',
  fontWeight: 600,
  color: 'var(--foreground-color-emphasis)',
});

export const depKeyClass = css({
  padding: '0 5px',
  borderRadius: '4px',
  fontSize: '11px',
  lineHeight: '17px',
  color: 'var(--foreground-color-secondary)',
  background: 'var(--background-color-subtle)',
  fontFamily: 'var(--font-family-mono)',
});

export const depMetaClass = css({
  fontSize: '11px',
  color: 'var(--foreground-color-secondary)',
});

export const depSpacerClass = css({
  flex: 1,
  minWidth: '8px',
});

export const depTagClass = css({
  height: '18px',
  padding: '0 6px',
  borderRadius: '9px',
  fontSize: '11px',
  lineHeight: '18px',
  color: 'var(--foreground-color-secondary)',
  background: 'var(--background-color-emphasis)',
});

export const depTagDangerClass = css({
  color: 'var(--danger-color)',
  background: 'var(--el-color-danger-light-9)',
});

export const depTagWarningClass = css({
  color: 'var(--warning-color)',
  background: 'var(--el-color-warning-light-9)',
});

export const refCountClass = css({
  fontSize: '11px',
  color: 'var(--foreground-color-secondary)',
  fontVariantNumeric: 'tabular-nums',
});

export const depDescriptionClass = css({
  marginTop: '6px',
  fontSize: '12px',
  lineHeight: '18px',
  color: 'var(--foreground-color-secondary)',
});

export const refListClass = css({
  display: 'flex',
  flexWrap: 'wrap',
  gap: '6px',
  marginTop: '8px',
});

const refChipBase = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
  height: '24px',
  padding: '0 8px',
  border: '1px solid var(--border-color-light)',
  borderRadius: '6px',
  background: 'var(--background-color-subtle)',
  fontFamily: 'inherit',
  fontSize: '11px',
  color: 'var(--foreground-color)',
});

export const refChipClass = css([
  refChipBase,
  {
    cursor: 'pointer',
    transition: 'border-color .15s, color .15s',
    '&:hover': {
      borderColor: 'var(--primary-color)',
      color: 'var(--primary-color)',
    },
  },
]);

export const refChipStaticClass = css([
  refChipBase,
  {
    cursor: 'default',
    color: 'var(--foreground-color-secondary)',
  },
]);

export const refViaClass = css({
  color: 'var(--foreground-color-secondary)',
});

// ==================== 检查 ====================

export const filterRowClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  marginBottom: '12px',
});

export const filterButtonClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '5px',
  height: '28px',
  padding: '0 11px',
  border: '1px solid var(--border-color-light)',
  borderRadius: '8px',
  background: 'var(--background-color-white)',
  fontFamily: 'inherit',
  fontSize: '12px',
  color: 'var(--foreground-color-secondary)',
  cursor: 'pointer',
  transition: 'background-color .15s, color .15s, border-color .15s',
  '&:hover': {
    color: 'var(--foreground-color-emphasis)',
    borderColor: 'var(--border-color-strong)',
  },
});

export const filterActiveClass = css({
  color: 'var(--primary-color)',
  background: 'var(--el-color-primary-light-9)',
  borderColor: 'var(--el-color-primary-light-7)',
  '&:hover': {
    color: 'var(--primary-color)',
    background: 'var(--el-color-primary-light-9)',
    borderColor: 'var(--el-color-primary-light-7)',
  },
});

export const filterCountClass = css({
  fontSize: '11px',
  fontVariantNumeric: 'tabular-nums',
});

/** 筛选行右侧的次要操作（AI 诊断）：靠右对齐，与筛选按钮同高 */
export const filterActionsClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  marginLeft: 'auto',
});

export const diagnoseButtonClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '5px',
  flexShrink: 0,
  height: '28px',
  padding: '0 11px',
  border: '1px solid var(--el-color-primary-light-7)',
  borderRadius: '8px',
  background: 'var(--el-color-primary-light-9)',
  fontFamily: 'inherit',
  fontSize: '12px',
  fontWeight: 500,
  lineHeight: 1,
  color: 'var(--primary-color)',
  cursor: 'pointer',
  transition: 'background-color .15s, border-color .15s',
  '&:hover': {
    background: 'var(--el-color-primary-light-8)',
    borderColor: 'var(--primary-color)',
  },
  '&:disabled': {
    opacity: 0.5,
    cursor: 'not-allowed',
  },
});

/** 该级别没有问题时按钮淡出并禁用，避免点了只看空态 */
export const filterDisabledClass = css({
  opacity: 0.5,
  cursor: 'not-allowed',
  '&:hover': {
    color: 'var(--foreground-color-secondary)',
    borderColor: 'var(--border-color-light)',
  },
});

export const issueListClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '8px',
});

export const issueItemClass = css({
  position: 'relative',
  display: 'flex',
  alignItems: 'flex-start',
  gap: '10px',
  padding: '10px 12px 10px 14px',
  borderRadius: '8px',
  border: '1px solid var(--border-color-light)',
  background: 'var(--background-color-white)',
  overflow: 'hidden',
  transition: 'border-color .15s, background-color .15s',
  '&:hover': { borderColor: 'var(--border-color-strong)' },
});

/** 有归属组件的条目整行可点：定位不再只靠右侧小按钮 */
export const issueItemClickableClass = css({
  cursor: 'pointer',
  '&:hover': {
    borderColor: 'var(--el-color-primary-light-7)',
    background: 'var(--el-color-primary-light-9)',
  },
});

const severityBarBase = css({
  position: 'absolute',
  top: 0,
  bottom: 0,
  left: 0,
  width: '3px',
});

export const severityBarErrorClass = css([severityBarBase, { background: 'var(--danger-color)' }]);
export const severityBarWarningClass = css([severityBarBase, { background: 'var(--warning-color)' }]);
export const severityBarInfoClass = css([severityBarBase, { background: 'var(--info-color)' }]);

export const severityIconClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '20px',
  height: '20px',
  flexShrink: 0,
  marginTop: '1px',
});

export const severityErrorClass = css({ color: 'var(--danger-color)' });
export const severityWarningClass = css({ color: 'var(--warning-color)' });
export const severityInfoClass = css({ color: 'var(--info-color)' });

export const issueBodyClass = css({
  flex: 1,
  minWidth: 0,
});

export const issueTitleLineClass = css({
  display: 'flex',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: '6px',
});

export const issueTitleClass = css({
  fontSize: '12px',
  fontWeight: 600,
  color: 'var(--foreground-color-emphasis)',
});

export const issueCategoryClass = css({
  height: '18px',
  padding: '0 6px',
  borderRadius: '9px',
  fontSize: '11px',
  lineHeight: '18px',
  color: 'var(--foreground-color-secondary)',
  background: 'var(--background-color-emphasis)',
});

export const issueElementClass = css({
  maxWidth: '240px',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  height: '18px',
  padding: '0 6px',
  borderRadius: '9px',
  fontSize: '11px',
  lineHeight: '18px',
  color: 'var(--primary-color)',
  background: 'var(--el-color-primary-light-9)',
});

export const issueDetailClass = css({
  marginTop: '4px',
  fontSize: '12px',
  lineHeight: '19px',
  color: 'var(--foreground-color-secondary)',
  wordBreak: 'break-word',
});

export const locateButtonClass = css({
  flexShrink: 0,
  alignSelf: 'center',
  height: '24px',
  padding: '0 9px',
  border: '1px solid var(--border-color-light)',
  borderRadius: '6px',
  background: 'var(--background-color-white)',
  fontFamily: 'inherit',
  fontSize: '11px',
  color: 'var(--foreground-color)',
  cursor: 'pointer',
  transition: 'border-color .15s, color .15s',
  '&:hover': {
    borderColor: 'var(--primary-color)',
    color: 'var(--primary-color)',
  },
});

// ==================== 运行时自检 ====================

export const runtimeStackClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '12px',
});

/** 卡片：自检范围 / 运行结果共用同一套外壳 */
export const runtimeCardClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '12px',
  padding: '14px 16px',
  borderRadius: '10px',
  border: '1px solid var(--border-color-light)',
  background: 'var(--background-color-subtle)',
});

export const runtimeCardHeadClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '12px',
});

export const runtimeCardTitleGroupClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  minWidth: 0,
});

export const runtimeCardTitleClass = css({
  fontSize: '13px',
  fontWeight: 600,
  lineHeight: '20px',
  color: 'var(--foreground-color-emphasis)',
});

export const runtimeEnvChipClass = css({
  flexShrink: 0,
  height: '20px',
  padding: '0 8px',
  borderRadius: '10px',
  fontSize: '11px',
  fontWeight: 600,
  lineHeight: '20px',
  color: 'var(--primary-color)',
  background: 'var(--el-color-primary-light-9)',
});

export const runtimeCardMetaClass = css({
  flexShrink: 0,
  fontSize: '11px',
  lineHeight: '18px',
  color: 'var(--foreground-color-secondary)',
});

/** 主操作按钮 */
export const runButtonClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '6px',
  flexShrink: 0,
  height: '30px',
  padding: '0 14px',
  border: 'none',
  borderRadius: '7px',
  background: 'var(--primary-color)',
  fontFamily: 'inherit',
  fontSize: '12px',
  fontWeight: 600,
  color: 'var(--foreground-color-inverse)',
  whiteSpace: 'nowrap',
  cursor: 'pointer',
  transition: 'opacity .15s',
  '&:hover': { opacity: 0.9 },
  '&:disabled': { opacity: 0.6, cursor: 'not-allowed' },
});

/** 指标：比大数字网格更紧凑，一行放得下 */
export const runtimeMetricsClass = css({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: '6px',
});

export const runtimeMetricClass = css({
  display: 'inline-flex',
  alignItems: 'baseline',
  gap: '5px',
  height: '22px',
  padding: '0 9px',
  borderRadius: '6px',
  border: '1px solid var(--border-color-light)',
  background: 'var(--background-color-white)',
  fontSize: '11px',
  lineHeight: '20px',
  color: 'var(--foreground-color-secondary)',
});

export const runtimeMetricValueClass = css({
  fontSize: '13px',
  fontWeight: 600,
  color: 'var(--foreground-color-emphasis)',
  fontVariantNumeric: 'tabular-nums',
});

export const runtimeMetricWarnClass = css({
  color: 'var(--warning-color)',
});

/** 选项行 */
export const runtimeOptionsClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '2px',
  paddingTop: '10px',
  borderTop: '1px dashed var(--border-color-light)',
});

export const runtimeOptionRowClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  minHeight: '28px',
});

export const runtimeOptionLabelClass = css({
  flexShrink: 0,
  width: '92px',
  fontSize: '12px',
  color: 'var(--foreground-color-emphasis)',
});

export const runtimeOptionHintClass = css({
  minWidth: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  fontSize: '11px',
  color: 'var(--foreground-color-secondary)',
});

export const runtimeOptionWarnClass = css({
  color: 'var(--warning-color)',
});

/** 名称 chip：数据源 / 事件清单 */
export const runtimeChipRowClass = css({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: '6px',
});

export const runtimeChipLabelClass = css({
  flexShrink: 0,
  fontSize: '11px',
  lineHeight: '20px',
  color: 'var(--foreground-color-secondary)',
});

export const runtimeChipClass = css({
  maxWidth: '240px',
  overflow: 'hidden',
  padding: '0 8px',
  borderRadius: '10px',
  border: '1px solid var(--border-color-light)',
  background: 'var(--background-color-white)',
  fontSize: '11px',
  lineHeight: '18px',
  color: 'var(--foreground-color-secondary)',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});

export const runtimeChipEventClass = css({
  borderColor: 'var(--el-color-primary-light-7)',
  color: 'var(--primary-color)',
});

export const runtimeChipDashedClass = css({
  borderStyle: 'dashed',
});

/** 运行中的进度 */
export const runtimeProgressRowClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '10px',
});

export const runtimeProgressTrackClass = css({
  flex: 1,
  height: '3px',
  borderRadius: '2px',
  background: 'var(--background-color-emphasis)',
  overflow: 'hidden',
});

export const runtimeProgressBarClass = css({
  height: '100%',
  borderRadius: '2px',
  background: 'var(--primary-color)',
  transition: 'width .25s ease',
});

export const runtimeProgressTextClass = css({
  flexShrink: 0,
  fontSize: '11px',
  color: 'var(--foreground-color-secondary)',
  fontVariantNumeric: 'tabular-nums',
});

/** 尚未运行时的说明块 */
export const runtimeIntroClass = css({
  display: 'flex',
  alignItems: 'flex-start',
  gap: '10px',
  padding: '12px 14px',
  borderRadius: '10px',
  border: '1px dashed var(--border-color-light)',
  color: 'var(--foreground-color-secondary)',
});

export const runtimeIntroIconClass = css({
  flexShrink: 0,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '26px',
  height: '26px',
  borderRadius: '50%',
  color: 'var(--primary-color)',
  background: 'var(--el-color-primary-light-9)',
});

export const runtimeIntroBodyClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '2px',
  minWidth: 0,
  fontSize: '12px',
  lineHeight: '19px',
});

export const runtimeIntroTitleClass = css({
  fontSize: '12px',
  fontWeight: 600,
  color: 'var(--foreground-color-emphasis)',
});

/** 运行异常提示 */
export const runtimeErrorClass = css({
  padding: '8px 12px',
  borderRadius: '8px',
  background: 'var(--el-color-danger-light-9)',
  fontSize: '12px',
  lineHeight: '19px',
  color: 'var(--danger-color)',
});

/** 结果摘要计数 */
export const runtimeCountRowClass = css({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: '6px',
});

const runtimeCountBase = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '4px',
  height: '20px',
  padding: '0 8px',
  borderRadius: '10px',
  fontSize: '11px',
  fontWeight: 600,
  lineHeight: '20px',
});

export const runtimeCountErrorClass = css([
  runtimeCountBase,
  { color: 'var(--danger-color)', background: 'var(--el-color-danger-light-9)' },
]);

export const runtimeCountWarningClass = css([
  runtimeCountBase,
  { color: 'var(--warning-color)', background: 'var(--el-color-warning-light-9)' },
]);

export const runtimeCountInfoClass = css([
  runtimeCountBase,
  { color: 'var(--foreground-color-secondary)', background: 'var(--background-color-emphasis)' },
]);

export const runtimeCountOkClass = css([
  runtimeCountBase,
  { color: 'var(--success-color)', background: 'var(--el-color-success-light-9)' },
]);

/** 请求结果表 */
export const requestTableClass = css({
  display: 'flex',
  flexDirection: 'column',
  borderRadius: '8px',
  border: '1px solid var(--border-color-light)',
  background: 'var(--background-color-white)',
  overflow: 'hidden',
});

export const requestGroupHeadClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  padding: '5px 12px',
  background: 'var(--background-color-subtle)',
  fontSize: '11px',
  lineHeight: '18px',
  color: 'var(--foreground-color-secondary)',
  '& + &': { borderTop: '1px solid var(--border-color-light)' },
});

export const requestRowClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '10px',
  padding: '7px 12px',
  fontSize: '12px',
  transition: 'background-color .12s',
  '& + &': { borderTop: '1px solid var(--border-color-light)' },
  '&:hover': { background: 'var(--background-color-subtle)' },
});

const requestStatusBase = css({
  flexShrink: 0,
  width: '32px',
  fontSize: '11px',
  fontWeight: 600,
});

export const statusOkClass = css([requestStatusBase, { color: 'var(--success-color)' }]);
export const statusFailedClass = css([requestStatusBase, { color: 'var(--danger-color)' }]);
export const statusPendingClass = css([requestStatusBase, { color: 'var(--warning-color)' }]);
export const statusSkippedClass = css([requestStatusBase, { color: 'var(--foreground-color-secondary)' }]);

export const requestNameClass = css({
  flex: 1,
  minWidth: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  color: 'var(--foreground-color-emphasis)',
});

export const requestMetaClass = css({
  flexShrink: 0,
  fontSize: '11px',
  color: 'var(--foreground-color-secondary)',
});

export const requestDurationClass = css({
  flexShrink: 0,
  width: '46px',
  textAlign: 'right',
  fontSize: '11px',
  color: 'var(--foreground-color-secondary)',
  fontVariantNumeric: 'tabular-nums',
});
