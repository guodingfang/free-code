/**
 * 样式集（StyleSet）领域模型与 Token 词表。
 *
 * 这里是 **Token key 的唯一合法集合**：任何样式值若要作为设计 token 使用，
 * 必须先在 `STYLE_SET_TOKEN_KEYS` 里登记。`tokenCatalog.ts` 负责补充中文名、
 * 分组、类型与明暗默认值，两处合起来构成完整词表。
 *
 * 约定：
 * - 保留键 `__mode` 存在 `tokens` map 内，不参与 CSS 变量输出；
 * - 存量样式集没有 `__mode` 时按 `both` 处理；
 * - 已移除的 `--background-color-glass` 不在词表中，读写时静默忽略。
 */

/** 样式集的适用模式：浅色 / 深色 / 通用 */
export type StyleSetMode = 'light' | 'dark' | 'both';

export type StyleSetStatus = 'enabled' | 'disabled';

/** 样式集：一组核心 Token 覆盖值（CSS 变量名 → 值），独立实体、模块经 styleSetIds 引用 */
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

/** 模式保留键：存在 tokens map 内，不输出为 CSS 变量 */
export const STYLE_SET_MODE_KEY = '__mode';

export const STYLE_SET_MODES: readonly StyleSetMode[] = ['light', 'dark', 'both'];

export const STYLE_SET_MODE_LABELS: Record<StyleSetMode, string> = {
  light: '浅色',
  dark: '深色',
  both: '通用',
};

/** 完整 Token key 词表（85 个）——唯一合法集合 */
export const STYLE_SET_TOKEN_KEYS = [
  // 品牌色（5）
  '--primary-color',
  '--primary-color-foreground',
  '--primary-color-hover',
  '--primary-color-active',
  '--primary-color-disabled',
  // 文字（7）
  '--foreground-color',
  '--foreground-color-secondary',
  '--foreground-color-emphasis',
  '--foreground-color-active',
  '--foreground-color-disabled',
  '--foreground-color-inverse',
  '--foreground-color-link',
  // 背景（8）
  '--background-color',
  '--background-color-subtle',
  '--background-color-emphasis',
  '--background-color-white',
  '--background-color-hover',
  '--background-color-active',
  '--background-color-disabled',
  '--background-color-inverse',
  // 边框与遮罩（5）
  '--border-color',
  '--border-color-light',
  '--border-color-strong',
  '--border-color-focus',
  '--overlay-color',
  // 反馈色（8）
  '--success-color',
  '--success-color-foreground',
  '--warning-color',
  '--warning-color-foreground',
  '--danger-color',
  '--danger-color-foreground',
  '--info-color',
  '--info-color-foreground',
  // 字体与排版（18）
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
  // 间距（7）
  '--spacing-xxs',
  '--spacing-xs',
  '--spacing-sm',
  '--spacing-md',
  '--spacing-lg',
  '--spacing-xl',
  '--spacing-2xl',
  // 圆角（4）
  '--border-radius',
  '--border-radius-sm',
  '--border-radius-lg',
  '--border-radius-full',
  // 阴影（4）
  '--shadow-sm',
  '--shadow-md',
  '--shadow-lg',
  '--shadow-focus',
  // 动效（4）
  '--transition-duration-fast',
  '--transition-duration-base',
  '--transition-duration-slow',
  '--transition-easing',
  // 交互效果（12）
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
  // 控件尺寸（3）
  '--control-height-sm',
  '--control-height-base',
  '--control-height-lg',
] as const;

export type StyleSetTokenKey = (typeof STYLE_SET_TOKEN_KEYS)[number];

/** Token 值类型，决定 Admin 表单控件与样式面板是否消费 */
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

/** 样式集是否适用于当前模式 */
export function isStyleSetModeMatched(tokens: Record<string, string> | null | undefined, mode: StyleSetMode): boolean {
  const styleSetMode = readStyleSetMode(tokens);
  return mode === 'both' || styleSetMode === 'both' || styleSetMode === mode;
}

/**
 * 剥离非法 key 与保留键，只保留词表内的核心 token。
 * 用于应用与保存前，保证 `--el-*`、已移除的毛玻璃变量等不会进入输出。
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

/** 去重并保持首次出现顺序 */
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
 * 按有序 id 列表组合样式集 token：越靠后优先级越高，模式不匹配 / 停用的跳过。
 * 返回的 key 只包含样式集显式定义的 token，未定义的继续继承父级。
 */
export function composeStyleSetTokens(
  styleSets: StyleSet[] | null | undefined,
  styleSetIds: string[] | null | undefined,
  mode: StyleSetMode,
): Record<string, string> {
  const styleSetMap = new Map<string, StyleSet>();
  (styleSets || []).forEach((styleSet) => styleSetMap.set(String(styleSet.id), styleSet));

  const result: Record<string, string> = {};
  uniqueStyleSetIds(styleSetIds).forEach((id) => {
    const styleSet = styleSetMap.get(id);
    if (!styleSet || styleSet.status === 'disabled') return;
    if (!isStyleSetModeMatched(styleSet.tokens, mode)) return;
    Object.assign(result, sanitizeStyleSetTokens(styleSet.tokens));
  });
  return result;
}

/**
 * 页面级三态解析：
 * - `undefined` → 跟随模块
 * - `[]` → 显式不使用
 * - `string[]` → 覆盖模块
 */
export function resolvePageStyleSetIds(
  pageStyleSetIds: string[] | null | undefined,
  moduleStyleSetIds: string[] | null | undefined,
): string[] {
  if (pageStyleSetIds === undefined || pageStyleSetIds === null) return uniqueStyleSetIds(moduleStyleSetIds);
  return uniqueStyleSetIds(pageStyleSetIds);
}

/** 收集元素级样式集 id（用于一次性拉取目录） */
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
