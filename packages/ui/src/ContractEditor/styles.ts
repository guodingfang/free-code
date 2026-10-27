import { css } from '@emotion/css';
import { ORIGIN_META } from './constants';

/* ===== 容器：每个区块是一张卡片（次级面标题条 + 表面色内容区） ===== */
export const rootClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '10px',
});

export const cardClass = css({
  border: '1px solid var(--border-color-light)',
  borderRadius: '8px',
  background: 'var(--background-color)',
  overflow: 'hidden',
});

export const cardHeadClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  padding: '7px 12px',
  background: 'var(--background-color-subtle)',
  borderBottom: '1px solid var(--border-color-light)',
});

export const cardTitleClass = css({
  flexShrink: 0,
  fontSize: '13px',
  fontWeight: 600,
  color: 'var(--foreground-color-emphasis)',
});

export const cardHintClass = css({
  flex: 1,
  minWidth: 0,
  overflow: 'hidden',
  fontSize: '12px',
  color: 'var(--foreground-color-secondary)',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});

export const cardBodyClass = css({
  padding: '6px 8px 8px',
});

export const switchLabelClass = css({
  display: 'inline-flex',
  flexShrink: 0,
  alignItems: 'center',
  gap: '6px',
  fontSize: '12px',
  color: 'var(--foreground-color-secondary)',
  cursor: 'pointer',
});

/* ===== 字段行 ===== */
// 操作按钮默认隐藏，悬浮 / 键盘聚焦时出现，行内只留「名称 + 类型 + 必填 + 来源」
export const rowClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  minHeight: '36px',
  padding: '3px 6px',
  borderRadius: '6px',
  transition: 'background-color 0.15s',
  '&:hover': { background: 'var(--background-color-hover)' },
  '&:hover .contract-row-actions, &:focus-within .contract-row-actions': {
    opacity: 1,
    pointerEvents: 'auto',
  },
});

export const subtreeClass = css({
  marginLeft: '18px',
  paddingLeft: '10px',
  borderLeft: '1px solid var(--border-color-light)',
});

export const toggleClass = css({
  display: 'inline-flex',
  flexShrink: 0,
  alignItems: 'center',
  justifyContent: 'center',
  width: '18px',
  height: '18px',
  padding: 0,
  border: 'none',
  borderRadius: '4px',
  background: 'transparent',
  color: 'var(--foreground-color-secondary)',
  cursor: 'pointer',
  transition: 'background-color 0.15s, color 0.15s',
  '&:hover': { background: 'var(--background-color-subtle)', color: 'var(--foreground-color-emphasis)' },
});

export const caretPlaceholderClass = css({ width: '18px', flexShrink: 0 });

export const nameInputClass = css({ width: '160px', flexShrink: 0 });

export const typeSelectClass = css({ width: '110px', flexShrink: 0 });

export const paramInSelectClass = css({ width: '90px', flexShrink: 0 });

export const requiredClass = css({
  flexShrink: 0,
  marginRight: 0,
  '& .el-checkbox__label': {
    paddingLeft: '4px',
    fontSize: '12px',
    color: 'var(--foreground-color-secondary)',
  },
});

export const scalarHintClass = css({
  flexShrink: 0,
  fontSize: '12px',
  color: 'var(--foreground-color-disabled)',
});

export const badgeClass = (origin: string) =>
  css({
    flexShrink: 0,
    fontSize: '11px',
    lineHeight: '16px',
    borderRadius: '4px',
    padding: '0 5px',
    color: ORIGIN_META[origin]?.color ?? 'var(--foreground-color-secondary)',
    background: ORIGIN_META[origin]?.bg ?? 'var(--background-color-subtle)',
  });

export const actionsClass = css({
  marginLeft: 'auto',
  display: 'inline-flex',
  flexShrink: 0,
  alignItems: 'center',
  gap: '2px',
  opacity: 0,
  // 隐藏时同时禁用指针事件，避免在空白处误点到看不见的删除按钮
  pointerEvents: 'none',
  transition: 'opacity 0.15s',
});

export const iconBtnClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '22px',
  height: '22px',
  padding: 0,
  border: 'none',
  borderRadius: '5px',
  background: 'transparent',
  color: 'var(--foreground-color-secondary)',
  cursor: 'pointer',
  transition: 'background-color 0.15s, color 0.15s',
  '&:hover:not(:disabled)': {
    background: 'var(--background-color-subtle)',
    color: 'var(--foreground-color-emphasis)',
  },
  '&:disabled': { color: 'var(--foreground-color-disabled)', cursor: 'not-allowed' },
});

export const dangerIconBtnClass = css({
  '&:hover:not(:disabled)': {
    background: 'color-mix(in srgb, var(--danger-color) 12%, transparent)',
    color: 'var(--danger-color)',
  },
});

// 信息按钮常驻（提示该字段还带描述 / 示例），有描述时点亮主色
export const infoBtnClass = css({
  flexShrink: 0,
  '&:hover:not(:disabled)': {
    background: 'color-mix(in srgb, var(--primary-color) 10%, transparent)',
    color: 'var(--primary-color)',
  },
});

export const addRowClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '4px',
  width: '100%',
  marginTop: '6px',
  padding: '5px 8px',
  border: '1px dashed var(--border-color)',
  borderRadius: '6px',
  background: 'transparent',
  color: 'var(--foreground-color-secondary)',
  fontSize: '12px',
  cursor: 'pointer',
  transition: 'background-color 0.15s, border-color 0.15s, color 0.15s',
  '&:hover': {
    borderColor: 'var(--primary-color)',
    background: 'color-mix(in srgb, var(--primary-color) 8%, transparent)',
    color: 'var(--primary-color)',
  },
});

export const staleRowClass = css({ opacity: 0.55 });

export const emptyClass = css({
  padding: '12px 0',
  fontSize: '12px',
  color: 'var(--foreground-color-disabled)',
  textAlign: 'center',
});

export const paginationClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  marginTop: '6px',
  padding: '1px 8px',
  borderRadius: '10px',
  background: 'var(--background-color-subtle)',
  fontSize: '11px',
  color: 'var(--foreground-color-secondary)',
});

export const popoverClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '8px',
});

export const popoverLabelClass = css({
  marginBottom: '4px',
  fontSize: '12px',
  color: 'var(--foreground-color-secondary)',
});
