import { css } from '@emotion/css';

/**
 * 共享样式。
 *
 * 共享包不使用 Tailwind：颜色全部走运行时 CSS 变量（由编辑器 / admin 的 token 注入），
 * `--elx-*` 是 vue-element-plus-x 自己的变量，需要做一层映射。
 *
 * 组件样式带 `data-v-*` 作用域（每条规则多一层属性选择器），覆盖内部节点时统一用 `&&`
 * 再抬一级权重，避免依赖样式注入顺序。
 */

export const aiTokens = {
  surface: 'var(--background-color, var(--el-bg-color, #ffffff))',
  subtle: 'var(--background-color-subtle, var(--el-fill-color-light, #f4f4f5))',
  /** 画布色：比表面更暗一档，用来托起卡片 / 代码块 */
  emphasis: 'var(--background-color-emphasis, var(--el-bg-color-page, #ececee))',
  border: 'var(--border-color-light, var(--el-border-color-light, #ececee))',
  borderStrong: 'var(--border-color, var(--el-border-color, #e4e4e7))',
  textPrimary: 'var(--foreground-color, var(--el-text-color-regular, #3f3f46))',
  textEmphasis: 'var(--foreground-color-emphasis, var(--el-text-color-primary, #18181b))',
  textSecondary: 'var(--foreground-color-secondary, var(--el-text-color-secondary, #71717a))',
  textDisabled: 'var(--foreground-color-disabled, var(--el-text-color-placeholder, #a1a1aa))',
  primary: 'var(--primary-color, var(--el-color-primary, #3185dc))',
  primaryHover: 'var(--primary-color-hover, var(--el-color-primary-light-3, #2b76c4))',
  primaryForeground: 'var(--primary-color-foreground, #ffffff)',
  warning: 'var(--warning-color, var(--el-color-warning, #e6a23c))',
  success: 'var(--success-color, var(--el-color-success, #67c23a))',
  danger: 'var(--danger-color, var(--el-color-danger, #f56c6c))',
  shadowSm: 'var(--shadow-sm, 0 1px 2px rgba(0, 0, 0, 0.05), 0 1px 3px rgba(0, 0, 0, 0.06))',
  shadowFocus: 'var(--shadow-focus, 0 0 0 3px rgba(49, 133, 220, 0.25))',
} as const;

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

/** 上下文提示文案：占满剩余宽度，长文案允许换行 */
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

/** 助手消息 = 头像 + 内容列（思考过程 + 正文 + 结果卡片） */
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

/** 历史消息不保留思考内容，只给一行字数提示 */
export const reasoningHintCss = css({
  paddingLeft: 2,
  fontSize: 12,
  lineHeight: '18px',
  color: textSecondary,
});
