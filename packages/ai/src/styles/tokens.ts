/**
 * 共享包不使用 Tailwind：颜色全部走运行时 CSS 变量（由编辑器 / admin 的 token 注入），
 * 元素级变量回落到 element-plus 的主题变量。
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
  shadowMd: 'var(--shadow-md, 0 4px 12px rgba(0, 0, 0, 0.08))',
  shadowLg: 'var(--shadow-lg, 0 12px 32px rgba(0, 0, 0, 0.12))',
  shadowFocus: 'var(--shadow-focus, 0 0 0 3px rgba(49, 133, 220, 0.25))',
} as const;
