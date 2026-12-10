import { css } from '@emotion/css';

export const formItemCss = css({ marginBottom: '16px' });
export const inputCss = css({ width: '100%' });
export const monoCss = css({ fontFamily: "'JetBrains Mono', Consolas, Menlo, monospace", fontSize: '12px' });
export const stackCss = css({ width: '100%', display: 'flex', flexDirection: 'column', gap: '6px' });
/** 操作说明：轻底色条，比裸灰字更容易扫到，也和下方字段拉开层次 */
export const opHintCss = css({
  marginTop: '6px',
  padding: '6px 10px',
  borderRadius: '6px',
  background: 'var(--background-color-subtle)',
  border: '1px solid var(--border-color-light)',
  fontSize: '12px',
  lineHeight: 1.6,
  color: 'var(--foreground-color-secondary)',
});
export const fieldHintCss = css({ fontSize: '12px', lineHeight: 1.6, color: 'var(--foreground-color-secondary)' });
export const sourceTipCss = css({ fontSize: '12px', lineHeight: 1.6, color: 'var(--foreground-color-secondary)' });
/** 生效条件解析失败时的输入框描边（红） */
export const whenInputErrorCss = css({
  '& .el-input__wrapper': { boxShadow: '0 0 0 1px var(--el-color-danger) inset' },
});
export const errorHintCss = css({
  fontSize: '12px',
  color: 'var(--el-color-danger)',
  lineHeight: 1.6,
  marginTop: '4px',
});
export const editorBoxCss = css({
  width: '100%',
  height: '120px',
  border: '1px solid var(--border-color)',
  borderRadius: '8px',
  overflow: 'hidden',
});
export const insertBarCss = css({ marginTop: '4px' });
export const storageRowCss = css({ display: 'flex', alignItems: 'center', gap: '6px', width: '100%' });
export const storageKindCss = css({ width: '136px', flexShrink: 0 });
export const storageModeCss = css({ width: '84px', flexShrink: 0 });
export const footerCss = css({ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' });
export const footerActionsCss = css({ display: 'flex', alignItems: 'center', gap: '8px' });
export const generatedCss = css({
  fontFamily: "'JetBrains Mono', Consolas, Menlo, monospace",
  fontSize: '12px',
  color: 'var(--el-text-color-placeholder)',
  lineHeight: 1.6,
  marginTop: '4px',
});
/** 分环境取值：头部一行（状态说明 + 展开开关），展开后每个环境一行 */
export const envPanelCss = css({
  width: '100%',
  display: 'flex',
  flexDirection: 'column',
  gap: '8px',
  padding: '10px 12px',
  borderRadius: '8px',
  background: 'var(--background-color-subtle)',
  border: '1px solid var(--border-color-light)',
});
export const envHeadCss = css({ display: 'flex', alignItems: 'center', gap: '10px' });
export const envHeadHintCss = css({
  flex: '1 1 auto',
  minWidth: 0,
  fontSize: '12px',
  lineHeight: 1.6,
  color: 'var(--foreground-color-secondary)',
});
export const envToggleCss = css({
  flexShrink: 0,
  display: 'inline-flex',
  alignItems: 'center',
  gap: '2px',
  padding: '0 2px',
  border: 'none',
  background: 'transparent',
  fontSize: '12px',
  lineHeight: '18px',
  color: 'var(--primary-color)',
  cursor: 'pointer',
  borderRadius: '4px',
  '&:hover': { textDecoration: 'underline' },
  '&:focus-visible': { outline: '2px solid var(--border-color-focus)', outlineOffset: '2px' },
});
export const envRowsCss = css({ display: 'flex', flexDirection: 'column', gap: '6px' });
export const envRowCss = css({ display: 'flex', alignItems: 'center', gap: '8px', width: '100%' });
export const envInputCss = css({ flex: '1 1 auto', minWidth: 0 });
export const envTagCss = css({
  width: '48px',
  flexShrink: 0,
  textAlign: 'center',
  fontSize: '12px',
  lineHeight: '22px',
  borderRadius: '4px',
  color: 'var(--foreground-color-secondary)',
  background: 'var(--background-color)',
  border: '1px solid var(--border-color-light)',
});
export const envTagActiveCss = css({
  color: 'var(--primary-color)',
  borderColor: 'var(--primary-color)',
  background: 'color-mix(in srgb, var(--primary-color) 10%, transparent)',
});
/** 单环境「重置」：清掉覆盖值，回落到默认值 */
export const envResetCss = css({
  flexShrink: 0,
  padding: '0 2px',
  border: 'none',
  background: 'transparent',
  fontSize: '11px',
  lineHeight: '18px',
  color: 'var(--foreground-color-secondary)',
  cursor: 'pointer',
  borderRadius: '4px',
  '&:hover': { color: 'var(--primary-color)' },
  '&:focus-visible': { outline: '2px solid var(--border-color-focus)', outlineOffset: '2px' },
});
export const envFootnoteCss = css({ fontSize: '11px', lineHeight: 1.6, color: 'var(--foreground-color-secondary)' });
export const envSourceCss = css({ width: '76px', flexShrink: 0 });
export const envStorageCss = css({
  flex: '1 1 auto',
  minWidth: 0,
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
});
export const envStorageKindCss = css({ width: '118px', flexShrink: 0 });
export const envStorageModeCss = css({ width: '78px', flexShrink: 0 });
