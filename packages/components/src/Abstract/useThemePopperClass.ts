import { inject } from 'vue';
import { THEME_POPPER_CLASS_KEY } from '@free-code/types';

/**
 * 主题弹层作用域：把最近一层 ThemeProvider 下发的 class 与用户配置的 popperClass 合并。
 *
 * Element Plus 的弹层默认 teleport 到 `<body>`，脱离 ThemeProvider 包裹，拿不到作用域里
 * 重写过的 `--el-*` 变量（日期面板选中色、下拉选中项等都会退回默认主题）。
 * ThemeProvider 会注入对应的 `.fc-theme-popper-N` 变量块，组件把 class 挂到 `popper-class` 上即可。
 *
 * 返回函数而不是字符串：每次 render 重新取，作用域切换（元素级样式集）后能及时跟上。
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
