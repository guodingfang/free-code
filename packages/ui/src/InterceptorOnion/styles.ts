import { css } from '@emotion/css';
import { LAYER_STYLE } from './model';

export const rootFlatCss = css({ display: 'flex', flexDirection: 'column' });
export const rootBoxCss = css({
  border: '1px solid var(--el-border-color-lighter)',
  borderRadius: '6px',
  padding: '8px 10px',
  background: 'var(--el-fill-color-blank)',
});

export const phaseHeadCss = css({
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  margin: '4px 0 2px',
});
export const dotCss = css({ flexShrink: 0, width: '6px', height: '6px', borderRadius: '50%' });
export const phaseTitleCss = css({ fontSize: '12px', fontWeight: 600, color: 'var(--el-text-color-primary)' });
export const phaseHintCss = css({ marginLeft: 'auto', fontSize: '11px', color: 'var(--el-text-color-placeholder)' });

export const layerRowCss = css({
  display: 'flex',
  alignItems: 'flex-start',
  gap: '6px',
  padding: '2px 0',
});
export const layerTagCss = (color: string, background: string) =>
  css({
    flexShrink: 0,
    fontSize: '11px',
    lineHeight: '18px',
    borderRadius: '3px',
    padding: '0 5px',
    color,
    background,
    whiteSpace: 'nowrap',
  });
export const layerCountCss = css({
  flexShrink: 0,
  fontSize: '11px',
  lineHeight: '18px',
  color: 'var(--el-text-color-placeholder)',
  whiteSpace: 'nowrap',
});

export const rulesWrapCss = css({
  flex: '1 1 auto',
  minWidth: 0,
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: '4px',
});
export const chipCss = css({
  maxWidth: '190px',
  border: '1px solid var(--el-border-color)',
  borderRadius: '4px',
  padding: '0 5px',
  fontSize: '11px',
  lineHeight: '18px',
  fontFamily: "'JetBrains Mono', Consolas, Menlo, monospace",
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  background: 'var(--el-bg-color)',
});
export const overlayChipCss = css({
  borderColor: LAYER_STYLE.overlay.color,
  background: 'color-mix(in srgb, var(--info-color) 6%, transparent)',
});
export const condCss = css({
  flexShrink: 0,
  fontSize: '10px',
  lineHeight: '16px',
  borderRadius: '3px',
  padding: '0 4px',
  color: 'var(--warning-color)',
  background: 'color-mix(in srgb, var(--warning-color) 16%, transparent)',
  cursor: 'help',
});
/** 分环境取值徽标（chip 只显示默认值摘要，此处标出哪些环境单独覆盖） */
export const envCss = css({
  flexShrink: 0,
  fontSize: '10px',
  lineHeight: '16px',
  borderRadius: '3px',
  padding: '0 4px',
  color: 'var(--info-color)',
  background: 'color-mix(in srgb, var(--info-color) 16%, transparent)',
  cursor: 'help',
});
export const struckCss = css({ textDecoration: 'line-through', opacity: 0.75 });
export const disabledCss = css({ opacity: 0.5, fontStyle: 'italic' });
export const noteCss = css({
  fontSize: '11px',
  lineHeight: '18px',
  color: 'var(--danger-color)',
  whiteSpace: 'nowrap',
});
export const emptyCss = css({
  fontSize: '11px',
  lineHeight: '18px',
  color: 'var(--el-text-color-placeholder)',
});
/** 整个阶段都没有规则时的单行说明（不再逐层列「未配置」） */
export const phaseEmptyCss = css({
  fontSize: '11px',
  lineHeight: '18px',
  color: 'var(--el-text-color-placeholder)',
  padding: '2px 0',
});

export const dividerCss = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  margin: '6px 0 2px',
  fontSize: '11px',
  color: 'var(--el-text-color-placeholder)',
  '&::before, &::after': {
    content: '""',
    flex: '1 1 auto',
    height: '1px',
    background: 'var(--el-border-color-lighter)',
  },
});
