import type { InjectionKey } from 'vue';

/**
 * 主题「弹层作用域」class 的注入键：EP 弹层 teleport 到 body，拿不到作用域里的 `--el-*` 变量，
 * 组件须把它合并进 `popper-class` 才能落回主题作用域；放在 types 以免 components 反向依赖 ui。
 */
export const THEME_POPPER_CLASS_KEY: InjectionKey<string> = Symbol('free-code-theme-popper-class');
