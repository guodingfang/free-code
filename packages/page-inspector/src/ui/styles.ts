import { css } from '@emotion/css';

/** 弹框外壳：头部底边线 + 压缩滚动条右侧留白 */
export const dialogClass = css({
  '.el-dialog__header': {
    paddingBottom: '14px',
    marginRight: 0,
    borderBottom: '1px solid var(--border-color-light)',
  },
  '.el-dialog__body .el-scrollbar': {
    paddingRight: '4px !important',
  },
});

export const headerWrapClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '12px',
  paddingRight: '28px',
  minWidth: 0,
});

export const headerIconClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '34px',
  height: '34px',
  flexShrink: 0,
  borderRadius: '10px',
  color: '#fff',
  background: 'linear-gradient(135deg, var(--primary-color), var(--el-color-primary-light-3))',
  boxShadow: '0 2px 8px var(--el-color-primary-light-8)',
});

export const headerTextClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '2px',
  minWidth: 0,
});

export const headerTitleLineClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
});

export const headerTitleClass = css({
  fontSize: '15px',
  fontWeight: 600,
  lineHeight: '20px',
  color: 'var(--foreground-color-emphasis)',
});

export const headerPageClass = css({
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  maxWidth: '420px',
  fontSize: '12px',
  lineHeight: '16px',
  color: 'var(--foreground-color-secondary)',
});

export const bodyClass = css({
  padding: '14px 2px 4px',
});

// ==================== 汇总条 ====================

export const summaryClass = css({
  display: 'flex',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: '10px',
  padding: '10px 12px',
  marginBottom: '14px',
  borderRadius: '8px',
  background: 'var(--background-color-subtle)',
  border: '1px solid var(--border-color-light)',
});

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

export const summaryDotClass = css({
  width: '6px',
  height: '6px',
  borderRadius: '50%',
  background: 'var(--border-color-strong)',
});

export const summaryItemClass = css({
  display: 'inline-flex',
  alignItems: 'baseline',
  gap: '4px',
  fontSize: '12px',
  color: 'var(--foreground-color-secondary)',
});

export const summaryValueClass = css({
  fontSize: '13px',
  fontWeight: 600,
  color: 'var(--foreground-color-emphasis)',
  fontVariantNumeric: 'tabular-nums',
});

// ==================== Tabs ====================

export const tabsClass = css({
  '.el-tabs__header': {
    margin: '0 0 16px',
  },
  '.el-tabs__nav-wrap::after': {
    display: 'none',
  },
  '.el-tabs__item': {
    height: '34px',
    lineHeight: '34px',
    padding: '0 16px',
    fontSize: '13px',
  },
});

export const tabLabelClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
});

export const tabBadgeClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  minWidth: '18px',
  height: '18px',
  padding: '0 5px',
  borderRadius: '9px',
  fontSize: '11px',
  fontWeight: 600,
  lineHeight: 1,
  color: 'var(--foreground-color-secondary)',
  background: 'var(--background-color-emphasis)',
});

export const tabBadgeAlertClass = css({
  color: 'var(--danger-color)',
  background: 'var(--el-color-danger-light-9)',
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

export const metricGridClass = css({
  display: 'grid',
  gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
  gap: '10px',
  '@media (max-width: 720px)': {
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  },
});

export const metricCardClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '3px',
  padding: '11px 13px',
  borderRadius: '8px',
  border: '1px solid var(--border-color-light)',
  background: 'var(--background-color-white)',
});

export const metricValueClass = css({
  fontSize: '20px',
  fontWeight: 600,
  lineHeight: '26px',
  color: 'var(--foreground-color-emphasis)',
  fontVariantNumeric: 'tabular-nums',
});

export const metricLabelClass = css({
  fontSize: '12px',
  color: 'var(--foreground-color-secondary)',
});

export const metricExtraClass = css({
  fontSize: '11px',
  color: 'var(--foreground-color-secondary)',
});

export const distributionListClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '8px',
});

export const distributionRowClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '10px',
});

export const distributionInfoClass = css({
  display: 'flex',
  alignItems: 'baseline',
  gap: '6px',
  width: '170px',
  flexShrink: 0,
});

export const distributionLabelClass = css({
  fontSize: '12px',
  color: 'var(--foreground-color)',
});

export const distributionTypeClass = css({
  fontSize: '11px',
  color: 'var(--foreground-color-secondary)',
  fontFamily: 'var(--font-family-mono)',
});

export const distributionTrackClass = css({
  flex: 1,
  height: '6px',
  borderRadius: '3px',
  background: 'var(--background-color-emphasis)',
  overflow: 'hidden',
});

export const distributionBarClass = css({
  height: '100%',
  borderRadius: '3px',
  background: 'linear-gradient(90deg, var(--primary-color), var(--el-color-primary-light-3))',
});

export const distributionCountClass = css({
  width: '34px',
  textAlign: 'right',
  flexShrink: 0,
  fontSize: '12px',
  fontWeight: 600,
  color: 'var(--foreground-color-emphasis)',
  fontVariantNumeric: 'tabular-nums',
});

export const detailGridClass = css({
  display: 'grid',
  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  gap: '8px 24px',
  '@media (max-width: 720px)': {
    gridTemplateColumns: '1fr',
  },
});

export const detailRowClass = css({
  display: 'flex',
  alignItems: 'baseline',
  justifyContent: 'space-between',
  gap: '12px',
  padding: '6px 0',
  borderBottom: '1px dashed var(--border-color-light)',
});

export const detailLabelClass = css({
  fontSize: '12px',
  color: 'var(--foreground-color-secondary)',
});

export const detailValueClass = css({
  fontSize: '12px',
  fontWeight: 500,
  color: 'var(--foreground-color)',
  textAlign: 'right',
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
  height: '26px',
  padding: '0 10px',
  border: '1px solid transparent',
  borderRadius: '6px',
  background: 'transparent',
  fontFamily: 'inherit',
  fontSize: '12px',
  color: 'var(--foreground-color-secondary)',
  cursor: 'pointer',
  transition: 'background-color .15s, color .15s',
  '&:hover': { background: 'var(--background-color-hover)' },
});

export const filterActiveClass = css({
  color: 'var(--primary-color)',
  background: 'var(--el-color-primary-light-9)',
  borderColor: 'var(--el-color-primary-light-7)',
  '&:hover': { background: 'var(--el-color-primary-light-9)' },
});

export const filterCountClass = css({
  fontSize: '11px',
  fontVariantNumeric: 'tabular-nums',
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
