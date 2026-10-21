import type { InjectionKey } from 'vue';

/**
 * 主题「弹层作用域」class 的注入键。
 *
 * 背景：Element Plus 的弹层（日期面板、下拉菜单、级联面板、时间面板等）默认 teleport 到
 * `<body>`，脱离了画布/元素上的 ThemeProvider 包裹，读不到作用域里重写过的 `--el-*` 变量
 * （典型表现：画布里的日期选择器选中日期还是默认蓝，而不是样式集的主色）。
 *
 * 约定：
 * - ThemeProvider 在 provide 这个键的同时，注入一段 `.fc-theme-popper-N { 变量… }` 的样式；
 * - 组件把拿到的 class 合并进 Element Plus 的 `popper-class`，弹层就重新落回主题作用域。
 *
 * 键放在 `@free-code/types` 而不是 `@free-code/ui`：ThemeProvider 在 ui、消费方在 components，
 * 两边都依赖 types，放这里才不会让 components 反向依赖 ui。
 */
export const THEME_POPPER_CLASS_KEY: InjectionKey<string> = Symbol('free-code-theme-popper-class');
