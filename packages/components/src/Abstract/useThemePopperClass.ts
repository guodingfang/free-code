import { inject } from 'vue';
import { THEME_POPPER_CLASS_KEY } from '@free-code/types';

/**
 * 主题弹层作用域：Element Plus 弹层 teleport 到 `<body>`，脱离 ThemeProvider 拿不到 `--el-*` 变量；
 * 这里合并 ThemeProvider 注入的 `.fc-theme-popper-N` 与用户配置的 popperClass。
 * 返回函数而非字符串：作用域（元素级样式集）切换后每次 render 都能重新取。
 */
export function useThemePopperClass(getUserPopperClass?: () => string | undefined): () => string | undefined {
  const themePopperClass = inject(THEME_POPPER_CLASS_KEY, '');
  return () => [themePopperClass, getUserPopperClass?.()].filter(Boolean).join(' ') || undefined;
}

/** 从组件配置里取用户自配的 popperClass（兼容 camelCase 与 kebab-case 两种写法） */
export function readPopperClass(config?: Record<string, any> | null): string | undefined {
  if (!config) return undefined;
  return config.popperClass ?? config['popper-class'] ?? undefined;
}
