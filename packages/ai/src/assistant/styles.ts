import { css, keyframes } from '@emotion/css';
import { aiTokens } from '../styles/tokens';

const {
  surface,
  subtle,
  border,
  borderStrong,
  textPrimary,
  textEmphasis,
  textSecondary,
  textDisabled,
  primary,
  primaryHover,
  primaryForeground,
  warning,
  danger,
  shadowFocus,
} = aiTokens;

/** 流式输出的光标：跟随生成节奏闪烁 */
const caretBlink = keyframes({
  '0%': { opacity: 1 },
  '50%': { opacity: 0 },
  '100%': { opacity: 1 },
});

/** 生成中的细环 */
const ringSpin = keyframes({
  from: { transform: 'rotate(0turn)' },
  to: { transform: 'rotate(1turn)' },
});

// ==================== 浮层外壳 ====================

/** 头部渐变底：把主题色稀释到表面色里，深浅主题都不会突兀 */
const headerTint = `color-mix(in srgb, ${primary} 6%, ${surface})`;

// ==================== 面板 ====================

export const panelClass = css({
  display: 'flex',
  flexDirection: 'column',
  width: '100%',
  boxSizing: 'border-box',
  background: surface,
  fontSize: 12,
  color: textPrimary,
});

export const headerClass = css({
  display: 'flex',
  alignItems: 'flex-start',
  gap: 10,
  padding: '12px 12px 11px 14px',
  borderBottom: `1px solid ${border}`,
  background: `linear-gradient(180deg, ${headerTint}, ${surface})`,
});

export const headerIconClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
  width: 28,
  height: 28,
  borderRadius: 9,
  background: `linear-gradient(135deg, ${primary}, ${primaryHover})`,
  color: primaryForeground,
  boxShadow: `0 2px 6px color-mix(in srgb, ${primary} 32%, transparent)`,
});

export const headerTextClass = css({
  flex: 1,
  minWidth: 0,
  display: 'flex',
  flexDirection: 'column',
  gap: 3,
});

export const titleClass = css({
  fontSize: 13,
  fontWeight: 600,
  lineHeight: '18px',
  letterSpacing: '.01em',
  color: textEmphasis,
});

export const descClass = css({
  fontSize: 11,
  lineHeight: '16px',
  color: textSecondary,
});

export const bodyClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: 10,
  padding: '12px 14px 10px',
});

/** 前置条件不满足时的提示条：解释「为什么现在不能生成」 */
export const noticeClass = css({
  display: 'flex',
  alignItems: 'flex-start',
  padding: '7px 10px',
  border: `1px solid color-mix(in srgb, ${warning} 30%, transparent)`,
  borderRadius: 8,
  background: `color-mix(in srgb, ${warning} 10%, ${surface})`,
  color: warning,
  fontSize: 11,
  lineHeight: '16px',
});

// ==================== 输入 ====================

/**
 * ElInput 的 textarea：EP 的 .el-textarea__inner 是未分层样式，
 * 用 `&&` 抬一级权重（0,3,0），不依赖样式注入顺序。
 */
export const inputClass = css({
  '&& .el-textarea__inner': {
    padding: '8px 10px 9px',
    border: 'none',
    borderRadius: 10,
    background: surface,
    boxShadow: `0 0 0 1px ${border} inset`,
    fontFamily: 'inherit',
    fontSize: 12,
    lineHeight: '18px',
    color: textPrimary,
    transition: 'box-shadow .15s, background-color .15s',
  },
  '&& .el-textarea__inner:hover': {
    boxShadow: `0 0 0 1px ${borderStrong} inset`,
  },
  '&& .el-textarea__inner:focus': {
    boxShadow: `0 0 0 1px ${primary} inset, ${shadowFocus}`,
  },
  // 字数统计压在输入框右下角：单独一块底，避免长文本盖住
  '&& .el-input__count': {
    right: 8,
    bottom: 6,
    padding: '0 4px',
    borderRadius: 4,
    background: surface,
    fontSize: 10,
    lineHeight: '14px',
    color: textDisabled,
  },
});

// ==================== 示例 ====================

export const examplesClass = css({
  display: 'flex',
  flexWrap: 'wrap',
  gap: 6,
});

/** 示例胶囊：基于封装 Button，只收敛到 11px / 圆角胶囊 */
export const exampleClass = css({
  '&&': {
    height: 24,
    maxWidth: '100%',
    padding: '0 10px',
    border: `1px solid ${border}`,
    borderRadius: 999,
    background: surface,
    color: textSecondary,
    fontSize: 11,
    fontWeight: 400,
    boxShadow: 'none',
    transition: 'border-color .15s, color .15s, background-color .15s',
  },
  '&& > span': {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  '&&:not(.is-disabled):hover': {
    borderColor: `color-mix(in srgb, ${primary} 55%, ${border})`,
    background: `color-mix(in srgb, ${primary} 6%, ${surface})`,
    color: primary,
  },
});

// ==================== 结果区 ====================

export const resultClass = css({
  minHeight: 92,
  maxHeight: 240,
  overflow: 'auto',
  padding: '10px 12px',
  border: `1px solid ${border}`,
  borderRadius: 10,
  background: subtle,
  boxSizing: 'border-box',
});

export const placeholderClass = css({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 7,
  minHeight: 70,
  padding: '6px 8px',
  color: textDisabled,
  fontSize: 11,
  lineHeight: '16px',
  textAlign: 'center',
});

export const placeholderIconClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 26,
  height: 26,
  borderRadius: 8,
  background: `color-mix(in srgb, ${primary} 8%, ${surface})`,
  color: `color-mix(in srgb, ${primary} 55%, ${textDisabled})`,
});

export const stackClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: 6,
});

/** 生成 / 思考中的状态行：细环 + 文案 */
export const statusRowClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: 6,
  fontSize: 11,
  lineHeight: '16px',
  color: textSecondary,
});

export const spinnerClass = css({
  flexShrink: 0,
  width: 12,
  height: 12,
  borderRadius: '50%',
  border: `1.5px solid color-mix(in srgb, ${primary} 22%, transparent)`,
  borderTopColor: primary,
  animation: `${ringSpin} .8s linear infinite`,
});

export const caretClass = css({
  display: 'inline-block',
  width: 2,
  height: 12,
  marginLeft: 2,
  borderRadius: 1,
  verticalAlign: '-2px',
  background: primary,
  animation: `${caretBlink} .9s step-end infinite`,
});

export const monoClass = css({
  margin: 0,
  whiteSpace: 'pre-wrap',
  wordBreak: 'break-all',
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
  fontSize: 11,
  lineHeight: '17px',
  color: textPrimary,
});

export const secondaryTextClass = css({
  fontSize: 11,
  lineHeight: '16px',
  color: textSecondary,
});

export const warningTextClass = css({
  fontSize: 11,
  lineHeight: '16px',
  color: warning,
});

export const dangerTextClass = css({
  fontSize: 11,
  lineHeight: '16px',
  color: danger,
});

// ==================== 底栏 ====================

export const footerClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  padding: '10px 14px 12px',
  borderTop: `1px solid ${border}`,
});

export const hintClass = css({
  flex: 1,
  minWidth: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  fontSize: 11,
  lineHeight: '16px',
  color: textSecondary,
});

export const actionsClass = css({
  display: 'flex',
  alignItems: 'center',
  flexShrink: 0,
  gap: 8,
});

/** 动作按钮内「图标 + 文案」的间距（EP 只处理 el-icon，原生 svg 需要自己给） */
export const actionButtonClass = css({
  '&& > span': {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
  },
});
