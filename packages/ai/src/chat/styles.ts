import { css, keyframes } from '@emotion/css';
import { aiTokens } from '../styles/tokens';

/**
 * 对话区样式：vue-element-plus-x 的 `--elx-*` 变量需映射到 token；规则带 `data-v-*` 作用域，
 * 覆盖内部节点时统一用 `&&` 抬权重，避免依赖注入顺序。
 */

export { aiTokens };

const {
  surface,
  subtle,
  border,
  textPrimary,
  textEmphasis,
  textSecondary,
  primary,
  primaryForeground,
  warning,
  shadowSm,
  shadowFocus,
} = aiTokens;

export const wrapCss = css({
  display: 'flex',
  flexDirection: 'column',
  width: '100%',
  height: '100%',
  overflow: 'hidden',
  background: surface,
  // element-plus-x 的默认值里有几个硬编码白色，暗色主题下需要接回仓库 token
  '--elx-bg-surface': surface,
  '--elx-bg-page': subtle,
  '--elx-border-color': border,
  '--elx-bubble-bg': subtle,
  '--elx-bubble-text-color': textPrimary,
  '--elx-bubble-radius': '12px',
  '--elx-thinking-trigger-bg': surface,
  '--elx-thinking-trigger-bg-hover': subtle,
  '--elx-thinking-trigger-border-color': border,
  '--elx-text-color-primary': textEmphasis,
  '--elx-text-color-regular': textPrimary,
});

export const bodyCss = css({
  flex: 1,
  minHeight: 0,
  display: 'flex',
  flexDirection: 'column',
  background: surface,
});

export const listCss = css({
  flex: 1,
  minHeight: 0,
  boxSizing: 'border-box',
  '&& .elx-bubble-list__list': {
    padding: '24px 28px 16px',
    gap: 22,
    boxSizing: 'border-box',
  },
  // 弹框在窄窗下只剩 ~450px，28px 边距会明显挤压正文
  '@media (max-width: 560px)': {
    '&& .elx-bubble-list__list': {
      padding: '16px 16px 8px',
      gap: 18,
    },
  },
});

/** 气泡内容默认不保留换行，这里通过 content 插槽保留 \n 换行 */
export const contentCss = css({
  whiteSpace: 'pre-wrap',
  wordBreak: 'break-word',
  fontSize: 14,
  lineHeight: 1.75,
  color: textPrimary,
});

/** parseOk=false 时展示模型原始输出：只读、保留格式，绝不用 v-html */
export const rawCss = css({
  margin: 0,
  maxHeight: 280,
  overflow: 'auto',
  whiteSpace: 'pre-wrap',
  wordBreak: 'break-word',
  padding: '10px 12px',
  borderRadius: 10,
  background: subtle,
  border: `1px solid ${border}`,
  fontSize: 12,
  lineHeight: 1.7,
  color: textSecondary,
  fontFamily: 'var(--font-family-mono, Consolas, Menlo, monospace)',
});

export const senderWrapCss = css({
  flexShrink: 0,
  padding: '12px 28px 18px',
  borderTop: `1px solid ${border}`,
  background: surface,
  '@media (max-width: 560px)': {
    padding: '12px 16px 14px',
  },
});

/** XSender 用 --chat-* 决定输入区配色，默认值在暗色下不可读 */
export const senderCss = css({
  '--chat-text': textPrimary,
  '--chat-text-placeholder': 'var(--foreground-color-disabled, var(--el-text-color-placeholder, #a1a1aa))',
  '--chat-rect-padding': '12px',

  '&&.elx-x-sender': {
    border: `1px solid ${aiTokens.borderStrong}`,
    borderRadius: 12,
    background: surface,
    boxShadow: shadowSm,
    transition: 'border-color 0.15s ease, box-shadow 0.15s ease',
  },
  // 组件默认用 :after 再画一圈 2px 边框，和自定义边框叠在一起会很脏
  '&&.elx-x-sender:after': {
    display: 'none',
  },
  '&&.elx-x-sender:focus-within': {
    borderColor: primary,
    boxShadow: shadowFocus,
  },
  '&& .chat-placeholder-wrap': {
    fontWeight: 400,
    fontStyle: 'normal',
    fontSize: 14,
  },
  '&& .chat-rich-text': {
    minHeight: 44,
    padding: '11px 14px',
    fontSize: 14,
    lineHeight: '22px',
  },
  '&& .chat-rich-text::-webkit-scrollbar': {
    width: 6,
  },
  '&& .elx-x-sender__send-button .el-button': {
    width: 32,
    height: 32,
    borderRadius: '50%',
    border: `1px solid ${border}`,
    background: subtle,
    color: textSecondary,
    transition: 'background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease',
  },
  '&& .elx-x-sender__send-button .el-button:not(.is-disabled)': {
    borderColor: primary,
    background: primary,
    color: primaryForeground,
  },
  '&& .elx-x-sender__send-button .el-button:not(.is-disabled):hover': {
    borderColor: aiTokens.primaryHover,
    background: aiTokens.primaryHover,
    color: primaryForeground,
  },
  '&& .elx-x-sender__loading-button .el-button': {
    width: 32,
    height: 32,
    borderRadius: '50%',
  },
});

export const hintCss = css({
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  marginBottom: 10,
  padding: '7px 12px',
  borderRadius: 10,
  fontSize: 12,
  lineHeight: '18px',
  color: primary,
  background: 'var(--el-color-primary-light-9, #ecf5ff)',
  '&::before': {
    content: '""',
    flexShrink: 0,
    width: 6,
    height: 6,
    borderRadius: '50%',
    background: 'currentColor',
  },
});

export const hintTextCss = css({
  flex: 1,
  minWidth: 0,
});

/** 「优先修改选中元素」这类提示只对当前上下文有效，给一个手动关闭入口 */
export const hintCloseCss = css({
  flexShrink: 0,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 18,
  height: 18,
  margin: '-2px -4px -2px 0',
  padding: 0,
  border: 'none',
  borderRadius: 5,
  background: 'transparent',
  color: 'currentColor',
  opacity: 0.6,
  cursor: 'pointer',
  transition: 'opacity 0.15s ease, background-color 0.15s ease',
  '&:hover': {
    opacity: 1,
    background: 'color-mix(in srgb, currentColor 14%, transparent)',
  },
  '&:focus-visible': {
    outline: '2px solid currentColor',
    outlineOffset: 1,
  },
});

export const disabledCss = css({
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  marginBottom: 10,
  padding: '7px 12px',
  borderRadius: 10,
  fontSize: 12,
  lineHeight: '18px',
  color: warning,
  background: 'var(--el-color-warning-light-9, #fdf6ec)',
  '&::before': {
    content: '""',
    flexShrink: 0,
    width: 6,
    height: 6,
    borderRadius: '50%',
    background: 'currentColor',
  },
});

export const assistantRowCss = css({
  display: 'flex',
  gap: 10,
  width: '100%',
  minWidth: 0,
  alignItems: 'flex-start',
});

export const assistantAvatarCss = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
  width: 28,
  height: 28,
  marginTop: 1,
  borderRadius: 9,
  color: primaryForeground,
  background: `linear-gradient(135deg, ${primary} 0%, var(--el-color-primary-light-3, ${primary}) 100%)`,
  boxShadow: shadowSm,
});

export const assistantBodyCss = css({
  display: 'flex',
  flexDirection: 'column',
  gap: 10,
  flex: 1,
  minWidth: 0,
});

export const userRowCss = css({
  display: 'flex',
  justifyContent: 'flex-end',
  width: '100%',
  minWidth: 0,
  '--elx-bubble-bg': 'var(--el-color-primary-light-9, #ecf5ff)',
  '--elx-bubble-text-color': textEmphasis,
  // 百分比 max-width 写在气泡内容上时，基准宽度由内容自身决定（循环依赖），
  // 中文会被压缩到两字一行；改成在气泡根节点上按整行宽度取 82%，内容层放开到 100%
  '&& .elx-bubble': {
    maxWidth: '82%',
  },
  '&& .elx-bubble .elx-bubble__content-wrapper': {
    maxWidth: '100%',
  },
  '&& .elx-bubble .elx-bubble__content-wrapper .elx-bubble__content': {
    maxWidth: '100%',
    padding: '9px 14px',
    borderRadius: 12,
    borderTopRightRadius: 4,
  },
});

/** 思考内容可能非常长，限高滚动，避免把整条消息顶出视口 */
export const thinkingCss = css({
  // 组件根节点是 margin: 0 auto 的块级元素，会把按钮撑到整行居中；这里改成左对齐的列
  '&&.elx-thinking': {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    width: '100%',
    margin: 0,
  },
  '&& .elx-thinking__trigger': {
    width: 'fit-content',
    gap: 6,
    margin: 0,
    marginBottom: 2,
    padding: '5px 10px',
    borderRadius: 999,
    border: `1px solid ${border}`,
    background: subtle,
    fontSize: 12,
  },
  '&& .elx-thinking__trigger:hover': {
    background: 'var(--background-color-hover, rgba(0, 0, 0, 0.05))',
  },
  '&& .elx-thinking__trigger .elx-thinking__label': {
    fontSize: 12,
    lineHeight: '18px',
    color: textSecondary,
  },
  '&& .elx-thinking__trigger .elx-thinking__status-icon': {
    fontSize: '1em',
  },
  '&& .elx-thinking__content-wrapper': {
    maxHeight: 260,
    overflow: 'auto',
  },
  '&& .elx-thinking__content pre': {
    margin: 0,
    padding: '10px 12px',
    borderRadius: 10,
    border: `1px solid ${border}`,
    background: subtle,
    fontSize: 12,
    lineHeight: 1.7,
    color: textSecondary,
  },
});

export const reasoningHintCss = css({
  paddingLeft: 2,
  fontSize: 12,
  lineHeight: '18px',
  color: textSecondary,
});

const spinKeyframes = keyframes({
  to: { transform: 'rotate(360deg)' },
});

/** 消息阶段提示：规划中 / 生成中 / 失败 / 已停止，替代原来只有气泡 loading 的隐式反馈 */
export const statusLineCss = css({
  display: 'flex',
  alignItems: 'center',
  gap: 7,
  minHeight: 18,
  paddingLeft: 2,
  fontSize: 12,
  lineHeight: '18px',
  color: textSecondary,
});

export const statusSpinnerCss = css({
  flexShrink: 0,
  width: 11,
  height: 11,
  borderRadius: '50%',
  border: `1.5px solid ${border}`,
  borderTopColor: primary,
  animation: `${spinKeyframes} 0.8s linear infinite`,
});

export const statusDotCss = css({
  flexShrink: 0,
  width: 6,
  height: 6,
  borderRadius: '50%',
  background: 'currentColor',
});

export const statusErrorCss = css({
  color: aiTokens.danger,
});

/** 模型原始输出：JSON 已格式化后仍走 Markdown 代码块，这里只提供标题与提示 */
export const rawBlockCss = css({
  display: 'flex',
  flexDirection: 'column',
  gap: 6,
  width: '100%',
  minWidth: 0,
});

export const rawHeaderCss = css({
  display: 'flex',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: 8,
  fontSize: 12,
  lineHeight: '18px',
  color: textSecondary,
});

export const rawBadgeCss = css({
  padding: '0 6px',
  borderRadius: 5,
  border: `1px solid ${border}`,
  background: subtle,
  fontSize: 11,
  lineHeight: '17px',
  color: textSecondary,
});

export const rawNoteCss = css({
  paddingLeft: 2,
  fontSize: 12,
  lineHeight: '18px',
  color: textSecondary,
});
