export { default as Themes } from './Themes';
export { default as ThemesPopover } from './ThemesPopover';
export { default as ThemeProvider, THEME_CONTEXT_KEY } from './ThemeProvider';

export {
  lightTokens,
  darkTokens,
  getBaseTokens,
  TOKEN_CATALOG,
  TOKEN_GROUPS,
  TOKEN_GROUP_LABELS,
  getTokenOptions,
  getTokenOptionGroups,
} from './tokenCatalog';

export type { CoreTokens, TokenDef, TokenGroupId, TokenSelectOption } from './tokenCatalog';

export {
  resolveTheme,
  resolveThemeTokens,
  resolveLayoutVars,
  adaptElementPlus,
  adaptVxe,
  layoutVars,
  lightVars,
  darkVars,
} from './varConfig';

export { getModeInitialValue, isTokenOverridden, getTokenDefaultHint } from './tokenHelpers';

/** 主题色预设与十六进制归一化：设置面板 / 主题气泡共用同一份色板 */
export { PRESET_COLORS } from './ThemesPopover/constants';
export { normalizeHex } from './ThemesPopover/utils';

export type { ThemeVars } from './varConfig';

export type { ThemeContext } from './ThemeProvider';

export { useTheme } from './themeState';
