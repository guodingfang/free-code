import { readonly, shallowRef, type ShallowRef } from 'vue';
import type { StyleSetMode } from '@free-code/types';

/**
 * 父应用主题（乾坤全局状态）→ 子应用亮/暗模式。
 *
 * 父应用（tian-ji-cloud）切换主题时把 `state.theme` 广播给子应用，取值是 `light` / `dark`；
 * 子应用自己的 token 体系与父应用的 CSS 变量不是一套，所以只映射模式，不抄颜色。
 *
 * 状态放在模块级：qiankun 的 `update()` 会整棵重挂子应用，组件内的 ref 会随之丢失，
 * 但父应用的主题没有变，重挂后不该闪回默认色。
 */
const globalTheme = shallowRef<StyleSetMode | undefined>(undefined);

/** 父应用可能传字符串、也可能是布尔；只认明确的 light / dark，其余当没传 */
export function resolveGlobalTheme(value: unknown): StyleSetMode | undefined {
  if (value === 'light' || value === 'dark') return value;
  return undefined;
}

/** 全局状态到达时调用；`state.theme` 缺失表示父应用还没初始化，保持当前值不闪 */
export function applyGlobalTheme(state: unknown): void {
  if (!state || typeof state !== 'object') return;
  const next = resolveGlobalTheme((state as Record<string, unknown>).theme);
  if (next && next !== globalTheme.value) globalTheme.value = next;
}

export function resetGlobalTheme(): void {
  globalTheme.value = undefined;
}

/** 组件侧读取：只读 ref，改主题只能走全局状态 */
export function useGlobalTheme(): Readonly<ShallowRef<StyleSetMode | undefined>> {
  return readonly(globalTheme) as Readonly<ShallowRef<StyleSetMode | undefined>>;
}
