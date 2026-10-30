import type { ComputedRef, InjectionKey } from 'vue';
import type { StyleSet, StyleSetMode } from '@free-code/types';

export interface ThemeContext {
  mode: ComputedRef<StyleSetMode>;
  styleSetIds: ComputedRef<string[]>;
  styleSets: ComputedRef<StyleSet[]>;
  /** 合并后的核心 token（未经过适配器） */
  tokens: ComputedRef<Record<string, string>>;
  /** 不含任何样式集的模式基础 token：子 Provider 以它为底，样式集才是「替换」而不是「叠加到父级结果上」 */
  baseTokens: ComputedRef<Record<string, string>>;
  /** 最终 CSS 变量（核心 + EP + vxe；根层额外含布局常量） */
  vars: ComputedRef<Record<string, string>>;
}

export const THEME_CONTEXT_KEY: InjectionKey<ThemeContext> = Symbol('free-code-theme');

/** 每个 Provider 一个唯一的弹层作用域 class，供 teleport 到 body 的 Element Plus 弹层挂载 */
let popperScopeSeed = 0;

export function nextPopperClassName(): string {
  popperScopeSeed += 1;
  return `fc-theme-popper-${popperScopeSeed}`;
}
