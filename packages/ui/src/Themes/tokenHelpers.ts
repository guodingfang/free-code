import type { StyleSetMode, StyleSetTokenKey } from '@free-code/types';
import { getBaseTokens, TOKEN_CATALOG } from './tokenCatalog';

/** 某模式下 token 的初始展示值：浅色/深色填该模式默认值，通用留空表示继承 */
export function getModeInitialValue(key: StyleSetTokenKey, mode: StyleSetMode): string {
  if (mode === 'both') return '';
  return getBaseTokens(mode)[key] || '';
}

/** Token 是否相对当前模式默认值被显式覆盖 */
export function isTokenOverridden(key: StyleSetTokenKey, mode: StyleSetMode, value: string | undefined): boolean {
  const normalized = (value || '').trim();
  if (!normalized) return false;
  if (mode === 'both') return true;
  return normalized !== getBaseTokens(mode)[key];
}

/** 卡片底部的默认值提示 */
export function getTokenDefaultHint(key: StyleSetTokenKey, mode: StyleSetMode): string {
  const def = TOKEN_CATALOG[key];
  if (mode === 'light') return `默认 ${def.defaultLight}`;
  if (mode === 'dark') return `默认 ${def.defaultDark}`;
  if (def.defaultLight === def.defaultDark) return `默认 ${def.defaultLight}`;
  return `浅色 ${def.defaultLight} / 深色 ${def.defaultDark}`;
}
