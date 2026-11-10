import { inject } from 'vue';
import { THEME_POPPER_CLASS_KEY } from '@free-code/types';

/**
 * EP 弹层 teleport 到 body，拿不到 `--el-*`；合并主题作用域与用户 popperClass，返回函数以便切换后重取。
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
