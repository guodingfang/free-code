/**
 * 样式集领域模型与 Token 词表。`STYLE_SET_TOKEN_KEYS` 是 Token key 的唯一合法集合；
 * 保留键 `__mode` 存于 tokens map 内、不输出 CSS 变量，缺省 / 非法值按 both 处理。
 */

export type StyleSetMode = 'light' | 'dark' | 'both';

export type StyleSetStatus = 'enabled' | 'disabled';

/** 一组核心 Token 覆盖值（CSS 变量名 → 值），模块经 styleSetIds 引用 */
export interface StyleSet {
  id: string;
  code: string;
  name: string;
  description?: string;
  status: StyleSetStatus;
  /** 核心 token + 保留键 `__mode`，mode 无关的旧数据按 both 处理 */
  tokens: Record<string, string>;
  createdAt: string;
  updatedAt: string;
}

export interface StyleSetListResult {
  list: StyleSet[];
  total: number;
}

/** 模式保留键：存于 tokens map 内，不输出为 CSS 变量 */
export const STYLE_SET_MODE_KEY = '__mode';

export const STYLE_SET_MODES: readonly StyleSetMode[] = ['light', 'dark', 'both'];

export const STYLE_SET_MODE_LABELS: Record<StyleSetMode, string> = {
  light: '浅色',
  dark: '深色',
  both: '通用',
};

/** 完整 Token key 词表，唯一合法集合 */
export const STYLE_SET_TOKEN_KEYS = [
  '--primary-color',
  '--primary-color-foreground',
  '--primary-color-hover',
  '--primary-color-active',
  '--primary-color-disabled',
  '--foreground-color',
  '--foreground-color-secondary',
  '--foreground-color-emphasis',
  '--foreground-color-active',
  '--foreground-color-disabled',
  '--foreground-color-inverse',
  '--foreground-color-link',
  '--background-color',
  '--background-color-subtle',
  '--background-color-emphasis',
  '--background-color-white',
  '--background-color-hover',
  '--background-color-active',
  '--background-color-disabled',
  '--background-color-inverse',
  '--border-color',
  '--border-color-light',
  '--border-color-strong',
  '--border-color-focus',
  '--overlay-color',
  '--success-color',
  '--success-color-foreground',
  '--warning-color',
  '--warning-color-foreground',
  '--danger-color',
  '--danger-color-foreground',
  '--info-color',
  '--info-color-foreground',
  '--font-family-base',
  '--font-family-mono',
  '--font-size-xs',
  '--font-size-sm',
  '--font-size-base',
  '--font-size-lg',
  '--font-size-xl',
  '--font-size-2xl',
  '--line-height-tight',
  '--line-height-base',
  '--line-height-relaxed',
  '--font-weight-normal',
  '--font-weight-medium',
  '--font-weight-semibold',
  '--font-weight-bold',
  '--letter-spacing-tight',
  '--letter-spacing-base',
  '--letter-spacing-wide',
  '--spacing-xxs',
  '--spacing-xs',
  '--spacing-sm',
  '--spacing-md',
  '--spacing-lg',
  '--spacing-xl',
  '--spacing-2xl',
  '--border-radius',
  '--border-radius-sm',
  '--border-radius-lg',
  '--border-radius-full',
  '--shadow-sm',
  '--shadow-md',
  '--shadow-lg',
  '--shadow-focus',
  '--transition-duration-fast',
  '--transition-duration-base',
  '--transition-duration-slow',
  '--transition-easing',
  '--effect-ripple-color',
  '--effect-ripple-opacity',
  '--effect-ripple-duration',
  '--effect-ripple-easing',
  '--effect-ripple-scale',
  '--effect-glow-color',
  '--effect-glow-color-secondary',
  '--effect-glow-width',
  '--effect-glow-blur',
  '--effect-glow-opacity',
  '--effect-glow-duration',
  '--effect-glow-easing',
  '--effect-lift-distance',
  '--effect-lift-shadow-color',
  '--effect-lift-duration',
  '--effect-lift-easing',
  '--effect-sheen-color',
  '--effect-sheen-opacity',
  '--effect-sheen-duration',
  '--effect-sheen-easing',
  '--effect-spotlight-color',
  '--effect-spotlight-opacity',
  '--effect-spotlight-radius',
  '--effect-spotlight-duration',
  '--effect-pulse-color',
  '--effect-pulse-blur',
  '--effect-pulse-spread',
  '--effect-pulse-opacity',
  '--effect-pulse-duration',
  '--effect-pulse-easing',
  '--control-height-sm',
  '--control-height-base',
  '--control-height-lg',
] as const;

export type StyleSetTokenKey = (typeof STYLE_SET_TOKEN_KEYS)[number];

/** 决定 Admin 表单控件与样式面板是否消费 */
export type StyleSetTokenType = 'color' | 'length' | 'number' | 'select' | 'shadow' | 'font';

const STYLE_SET_TOKEN_KEY_SET: ReadonlySet<string> = new Set(STYLE_SET_TOKEN_KEYS);

export function isStyleSetTokenKey(key: string): key is StyleSetTokenKey {
  return STYLE_SET_TOKEN_KEY_SET.has(key);
}

/** 读取样式集模式：缺省 / 非法值一律按 both（存量兼容） */
export function readStyleSetMode(tokens: Record<string, string> | null | undefined): StyleSetMode {
  const mode = tokens?.[STYLE_SET_MODE_KEY];
  return mode === 'light' || mode === 'dark' || mode === 'both' ? mode : 'both';
}

export function isStyleSetModeMatched(tokens: Record<string, string> | null | undefined, mode: StyleSetMode): boolean {
  const styleSetMode = readStyleSetMode(tokens);
  return mode === 'both' || styleSetMode === 'both' || styleSetMode === mode;
}

/**
 * 剥离非法 key 与保留键；用于应用与保存前，保证 `--el-*` 等不会进入输出。
 */
export function sanitizeStyleSetTokens(tokens: Record<string, unknown> | null | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!tokens) return result;
  Object.entries(tokens).forEach(([key, value]) => {
    if (!isStyleSetTokenKey(key)) return;
    if (value === undefined || value === null || value === '') return;
    result[key] = String(value);
  });
  return result;
}

/** 归一化写入后端前的 tokens：合法 key + `__mode` */
export function normalizeStyleSetTokens(
  tokens: Record<string, unknown> | null | undefined,
  mode: StyleSetMode = readStyleSetMode(tokens as Record<string, string>),
): Record<string, string> {
  return { ...sanitizeStyleSetTokens(tokens), [STYLE_SET_MODE_KEY]: mode };
}

export function uniqueStyleSetIds(ids: Array<string | number | null | undefined> | null | undefined): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  (ids || []).forEach((id) => {
    if (id === undefined || id === null || id === '') return;
    const key = String(id);
    if (seen.has(key)) return;
    seen.add(key);
    result.push(key);
  });
  return result;
}

/**
 * 按有序 id 取「最后一个可用」的样式集：启用、且对当前模式生效。
 * 叠加语义是**替换**——只有这一条的 token 生效，前面被选中的样式集整体让位。
 */
export function pickEffectiveStyleSet(
  styleSets: StyleSet[] | null | undefined,
  styleSetIds: string[] | null | undefined,
  mode: StyleSetMode,
): StyleSet | undefined {
  const styleSetMap = new Map<string, StyleSet>();
  (styleSets || []).forEach((styleSet) => styleSetMap.set(String(styleSet.id), styleSet));

  let winner: StyleSet | undefined;
  uniqueStyleSetIds(styleSetIds).forEach((id) => {
    const styleSet = styleSetMap.get(id);
    if (!styleSet || styleSet.status === 'disabled') return;
    if (!isStyleSetModeMatched(styleSet.tokens, mode)) return;
    winner = styleSet;
  });
  return winner;
}

/**
 * 替换语义的组合：只输出最后一条可用样式集的 token。
 * 未定义的 token 由调用方回落到基础主题，**不继承**前面被替换掉的样式集。
 */
export function composeStyleSetTokens(
  styleSets: StyleSet[] | null | undefined,
  styleSetIds: string[] | null | undefined,
  mode: StyleSetMode,
): Record<string, string> {
  const winner = pickEffectiveStyleSet(styleSets, styleSetIds, mode);
  return winner ? sanitizeStyleSetTokens(winner.tokens) : {};
}

/**
 * 页面级「每种模式各选一条」的生效 id：精确匹配当前模式的优先，其次通用集，同类取最后。
 * 页面把浅色、深色两条都存在同一个 `styleSetIds` 里，靠这条规则挑出当前模式该用谁。
 */
export function pickStyleSetIdForMode(
  styleSets: StyleSet[] | null | undefined,
  styleSetIds: string[] | null | undefined,
  mode: StyleSetMode,
): string | undefined {
  const styleSetMap = new Map<string, StyleSet>();
  (styleSets || []).forEach((styleSet) => styleSetMap.set(String(styleSet.id), styleSet));

  const candidates: StyleSet[] = [];
  uniqueStyleSetIds(styleSetIds).forEach((id) => {
    const styleSet = styleSetMap.get(id);
    if (!styleSet || styleSet.status === 'disabled') return;
    if (!isStyleSetModeMatched(styleSet.tokens, mode)) return;
    candidates.push(styleSet);
  });
  const exact = candidates.filter((styleSet) => readStyleSetMode(styleSet.tokens) === mode);
  const pool = exact.length ? exact : candidates;
  const winner = pool.length ? pool[pool.length - 1] : undefined;
  return winner ? String(winner.id) : undefined;
}

/** undefined = 跟随模块；[] = 显式不使用；string[] = 覆盖模块 */
export function resolvePageStyleSetIds(
  pageStyleSetIds: string[] | null | undefined,
  moduleStyleSetIds: string[] | null | undefined,
): string[] {
  if (pageStyleSetIds === undefined || pageStyleSetIds === null) return uniqueStyleSetIds(moduleStyleSetIds);
  return uniqueStyleSetIds(pageStyleSetIds);
}

export function collectElementStyleSetIds(
  elementsMap: Record<string, { config?: { styleSetId?: string } }> | null | undefined,
): string[] {
  const ids: string[] = [];
  Object.values(elementsMap || {}).forEach((entry) => {
    const id = entry?.config?.styleSetId;
    if (id) ids.push(id);
  });
  return uniqueStyleSetIds(ids);
}
