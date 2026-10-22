import {
  EFFECT_TOKEN_DEFS,
  STYLE_SET_TOKEN_KEYS,
  type EffectTokenKey,
  type StyleSetTokenKey,
  type StyleSetTokenType,
  type StyleSetMode,
} from '@free-code/types';

/** Token 分组 id（用于 Admin 折叠分组与 Token 选择器分组） */
export type TokenGroupId =
  | 'brand'
  | 'text'
  | 'background'
  | 'border'
  | 'feedback'
  | 'typography'
  | 'spacing'
  | 'radius'
  | 'shadow'
  | 'motion'
  | 'effect'
  | 'control';

export interface TokenDef {
  key: StyleSetTokenKey;
  /** 中文名 */
  label: string;
  group: TokenGroupId;
  type: StyleSetTokenType;
  defaultLight: string;
  defaultDark: string;
  /** select 类型的可选项 */
  options?: readonly string[];
}

/** 非效果类核心 token —— 效果 token 的默认值来自 EFFECT_TOKEN_DEFS，避免两处漂移 */
type CoreTokenKey = Exclude<StyleSetTokenKey, EffectTokenKey>;

const defineToken = (
  key: CoreTokenKey,
  label: string,
  group: TokenGroupId,
  type: StyleSetTokenType,
  defaultLight: string,
  defaultDark: string = defaultLight,
  options?: readonly string[],
): TokenDef => ({ key, label, group, type, defaultLight, defaultDark, options });

/**
 * 顺序即 Admin 表单与 Token 选择器的展示顺序。
 * `Record<CoreTokenKey, TokenDef>` 会在编译期提示遗漏 —— 新增 token 必须同时登记。
 */
const CORE_TOKEN_CATALOG: Record<CoreTokenKey, TokenDef> = {
  // 品牌色（5）：深色不需要另一套色相，提亮即可（白字在主色上的对比度保持 > 3.5）
  '--primary-color': defineToken('--primary-color', '主题色', 'brand', 'color', '#3185dc', '#3b82f6'),
  '--primary-color-foreground': defineToken(
    '--primary-color-foreground',
    '主题色上的文字',
    'brand',
    'color',
    '#ffffff',
  ),
  '--primary-color-hover': defineToken('--primary-color-hover', '主题色悬浮', 'brand', 'color', '#2b76c4', '#5b9cf7'),
  '--primary-color-active': defineToken('--primary-color-active', '主题色按下', 'brand', 'color', '#1f5f9e', '#7ab2fa'),
  '--primary-color-disabled': defineToken(
    '--primary-color-disabled',
    '主题色禁用',
    'brand',
    'color',
    '#a8c8e8',
    '#2b4563',
  ),

  // 文字（7）：灰阶取自中性色（zinc），深色不使用纯白正文，避免长时间阅读刺眼
  '--foreground-color': defineToken('--foreground-color', '默认文字', 'text', 'color', '#3f3f46', '#d4d4d8'),
  '--foreground-color-secondary': defineToken(
    '--foreground-color-secondary',
    '次要文字',
    'text',
    'color',
    '#71717a',
    '#a1a1aa',
  ),
  '--foreground-color-emphasis': defineToken(
    '--foreground-color-emphasis',
    '强调/标题',
    'text',
    'color',
    '#18181b',
    '#fafafa',
  ),
  '--foreground-color-active': defineToken(
    '--foreground-color-active',
    '激活/高亮',
    'text',
    'color',
    '#3185dc',
    '#60a5fa',
  ),
  '--foreground-color-disabled': defineToken(
    '--foreground-color-disabled',
    '禁用文字',
    'text',
    'color',
    '#a1a1aa',
    '#71717a',
  ),
  '--foreground-color-inverse': defineToken(
    '--foreground-color-inverse',
    '反色文字',
    'text',
    'color',
    '#fafafa',
    '#18181b',
  ),
  '--foreground-color-link': defineToken('--foreground-color-link', '链接文字', 'text', 'color', '#3185dc', '#60a5fa'),

  // 背景（8）
  // 语义：background / white = 卡片与面板表面；subtle = 栏位/表头/斑马纹；
  // emphasis = 页面画布（比表面更暗一档，用来托起卡片）；hover/active = 交互态。
  '--background-color': defineToken('--background-color', '主背景', 'background', 'color', '#ffffff', '#18181b'),
  '--background-color-subtle': defineToken(
    '--background-color-subtle',
    '浅背景',
    'background',
    'color',
    '#f4f4f5',
    '#232327',
  ),
  '--background-color-emphasis': defineToken(
    '--background-color-emphasis',
    '画布背景',
    'background',
    'color',
    '#ececee',
    '#0c0c0e',
  ),
  '--background-color-white': defineToken(
    '--background-color-white',
    '卡片白底',
    'background',
    'color',
    '#ffffff',
    '#18181b',
  ),
  '--background-color-hover': defineToken(
    '--background-color-hover',
    '悬浮背景',
    'background',
    'color',
    '#f4f4f5',
    '#2a2a2f',
  ),
  '--background-color-active': defineToken(
    '--background-color-active',
    '按下背景',
    'background',
    'color',
    '#e4e4e7',
    '#34343a',
  ),
  '--background-color-disabled': defineToken(
    '--background-color-disabled',
    '禁用背景',
    'background',
    'color',
    '#f4f4f5',
    '#1d1d20',
  ),
  '--background-color-inverse': defineToken(
    '--background-color-inverse',
    '反色背景',
    'background',
    'color',
    '#18181b',
    '#fafafa',
  ),

  // 边框与遮罩（5）
  '--border-color': defineToken('--border-color', '默认边框', 'border', 'color', '#e4e4e7', '#333338'),
  '--border-color-light': defineToken('--border-color-light', '浅边框', 'border', 'color', '#ececee', '#2a2a2f'),
  '--border-color-strong': defineToken('--border-color-strong', '强边框', 'border', 'color', '#d4d4d8', '#4a4a52'),
  '--border-color-focus': defineToken('--border-color-focus', '聚焦边框', 'border', 'color', '#3185dc', '#60a5fa'),
  '--overlay-color': defineToken(
    '--overlay-color',
    '弹层遮罩',
    'border',
    'color',
    'rgba(0,0,0,0.5)',
    'rgba(0,0,0,0.7)',
  ),

  // 反馈色（8）
  '--success-color': defineToken('--success-color', '成功色', 'feedback', 'color', '#67c23a'),
  '--success-color-foreground': defineToken('--success-color-foreground', '成功色文字', 'feedback', 'color', '#ffffff'),
  '--warning-color': defineToken('--warning-color', '警告色', 'feedback', 'color', '#e6a23c'),
  '--warning-color-foreground': defineToken('--warning-color-foreground', '警告色文字', 'feedback', 'color', '#ffffff'),
  '--danger-color': defineToken('--danger-color', '危险色', 'feedback', 'color', '#f56c6c'),
  '--danger-color-foreground': defineToken('--danger-color-foreground', '危险色文字', 'feedback', 'color', '#ffffff'),
  '--info-color': defineToken('--info-color', '信息色', 'feedback', 'color', '#909399'),
  '--info-color-foreground': defineToken('--info-color-foreground', '信息色文字', 'feedback', 'color', '#ffffff'),

  // 字体与排版（18）
  '--font-family-base': defineToken(
    '--font-family-base',
    '正文字体',
    'typography',
    'font',
    '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif',
  ),
  '--font-family-mono': defineToken(
    '--font-family-mono',
    '等宽字体',
    'typography',
    'font',
    '"SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace',
  ),
  '--font-size-xs': defineToken('--font-size-xs', '字号 XS', 'typography', 'length', '12px'),
  '--font-size-sm': defineToken('--font-size-sm', '字号 SM', 'typography', 'length', '13px'),
  '--font-size-base': defineToken('--font-size-base', '基础字号', 'typography', 'length', '14px'),
  '--font-size-lg': defineToken('--font-size-lg', '字号 LG', 'typography', 'length', '16px'),
  '--font-size-xl': defineToken('--font-size-xl', '字号 XL', 'typography', 'length', '20px'),
  '--font-size-2xl': defineToken('--font-size-2xl', '字号 2XL', 'typography', 'length', '24px'),
  '--line-height-tight': defineToken('--line-height-tight', '紧凑行高', 'typography', 'number', '1.25'),
  '--line-height-base': defineToken('--line-height-base', '基础行高', 'typography', 'number', '1.5'),
  '--line-height-relaxed': defineToken('--line-height-relaxed', '宽松行高', 'typography', 'number', '1.75'),
  '--font-weight-normal': defineToken('--font-weight-normal', '常规字重', 'typography', 'select', '400', undefined, [
    '300',
    '400',
    '500',
    '600',
    '700',
  ]),
  '--font-weight-medium': defineToken('--font-weight-medium', '中等字重', 'typography', 'select', '500', undefined, [
    '300',
    '400',
    '500',
    '600',
    '700',
  ]),
  '--font-weight-semibold': defineToken(
    '--font-weight-semibold',
    '半粗字重',
    'typography',
    'select',
    '600',
    undefined,
    ['300', '400', '500', '600', '700'],
  ),
  '--font-weight-bold': defineToken('--font-weight-bold', '粗体字重', 'typography', 'select', '700', undefined, [
    '300',
    '400',
    '500',
    '600',
    '700',
  ]),
  '--letter-spacing-tight': defineToken('--letter-spacing-tight', '紧凑字距', 'typography', 'length', '-0.01em'),
  '--letter-spacing-base': defineToken('--letter-spacing-base', '基础字距', 'typography', 'length', '0'),
  '--letter-spacing-wide': defineToken('--letter-spacing-wide', '宽松字距', 'typography', 'length', '0.02em'),

  // 间距（7）
  '--spacing-xxs': defineToken('--spacing-xxs', '间距 XXS', 'spacing', 'length', '2px'),
  '--spacing-xs': defineToken('--spacing-xs', '间距 XS', 'spacing', 'length', '4px'),
  '--spacing-sm': defineToken('--spacing-sm', '间距 SM', 'spacing', 'length', '8px'),
  '--spacing-md': defineToken('--spacing-md', '间距 MD', 'spacing', 'length', '12px'),
  '--spacing-lg': defineToken('--spacing-lg', '间距 LG', 'spacing', 'length', '16px'),
  '--spacing-xl': defineToken('--spacing-xl', '间距 XL', 'spacing', 'length', '24px'),
  '--spacing-2xl': defineToken('--spacing-2xl', '间距 2XL', 'spacing', 'length', '32px'),

  // 圆角（4）
  '--border-radius': defineToken('--border-radius', '基础圆角', 'radius', 'length', '6px'),
  '--border-radius-sm': defineToken('--border-radius-sm', '小圆角', 'radius', 'length', '4px'),
  '--border-radius-lg': defineToken('--border-radius-lg', '大圆角', 'radius', 'length', '8px'),
  '--border-radius-full': defineToken('--border-radius-full', '全圆角', 'radius', 'length', '9999px'),

  // 阴影（4）：浅色只用极轻的投影托起浮层；深色靠底色分档，投影只做补充
  '--shadow-sm': defineToken(
    '--shadow-sm',
    '小阴影',
    'shadow',
    'shadow',
    '0 1px 2px rgba(0,0,0,.05), 0 1px 3px rgba(0,0,0,.06)',
    '0 1px 2px rgba(0,0,0,.40)',
  ),
  '--shadow-md': defineToken(
    '--shadow-md',
    '中阴影',
    'shadow',
    'shadow',
    '0 4px 12px rgba(0,0,0,.08)',
    '0 4px 12px rgba(0,0,0,.45)',
  ),
  '--shadow-lg': defineToken(
    '--shadow-lg',
    '大阴影',
    'shadow',
    'shadow',
    '0 12px 32px rgba(0,0,0,.12)',
    '0 16px 40px rgba(0,0,0,.55)',
  ),
  '--shadow-focus': defineToken(
    '--shadow-focus',
    '聚焦光环',
    'shadow',
    'shadow',
    '0 0 0 3px rgba(49,133,220,.25)',
    '0 0 0 3px rgba(59,130,246,.35)',
  ),

  // 动效（4）
  '--transition-duration-fast': defineToken('--transition-duration-fast', '快过渡', 'motion', 'length', '120ms'),
  '--transition-duration-base': defineToken('--transition-duration-base', '基础过渡', 'motion', 'length', '200ms'),
  '--transition-duration-slow': defineToken('--transition-duration-slow', '慢过渡', 'motion', 'length', '320ms'),
  '--transition-easing': defineToken(
    '--transition-easing',
    '缓动曲线',
    'motion',
    'select',
    'cubic-bezier(0.4, 0, 0.2, 1)',
    undefined,
    ['linear', 'ease', 'ease-in', 'ease-out', 'ease-in-out', 'cubic-bezier(0.4, 0, 0.2, 1)'],
  ),

  // 控件尺寸（3）
  '--control-height-sm': defineToken('--control-height-sm', '小控件高度', 'control', 'length', '28px'),
  '--control-height-base': defineToken('--control-height-base', '基础控件高度', 'control', 'length', '32px'),
  '--control-height-lg': defineToken('--control-height-lg', '大控件高度', 'control', 'length', '40px'),
};

/** 效果 token 默认值来自 EFFECT_TOKEN_DEFS，避免与效果运行时两处漂移 */
const EFFECT_TOKEN_CATALOG = EFFECT_TOKEN_DEFS.reduce(
  (catalog, def) => {
    catalog[def.key] = {
      key: def.key,
      label: def.label,
      group: 'effect',
      type: def.type,
      defaultLight: def.defaultLight,
      defaultDark: def.defaultDark,
      options: 'options' in def ? def.options : undefined,
    };
    return catalog;
  },
  {} as Record<EffectTokenKey, TokenDef>,
);

/** 完整词表：核心 token + 效果 token */
export const TOKEN_CATALOG: Record<StyleSetTokenKey, TokenDef> = {
  ...CORE_TOKEN_CATALOG,
  ...EFFECT_TOKEN_CATALOG,
};

export interface TokenGroupDef {
  id: TokenGroupId;
  label: string;
  tokenKeys: StyleSetTokenKey[];
}

const GROUP_DEFS: ReadonlyArray<{ id: TokenGroupId; label: string }> = [
  { id: 'brand', label: '品牌色' },
  { id: 'text', label: '文字' },
  { id: 'background', label: '背景' },
  { id: 'border', label: '边框与遮罩' },
  { id: 'feedback', label: '反馈色' },
  { id: 'typography', label: '字体与排版' },
  { id: 'spacing', label: '间距' },
  { id: 'radius', label: '圆角' },
  { id: 'shadow', label: '阴影' },
  { id: 'motion', label: '动效' },
  { id: 'effect', label: '交互效果' },
  { id: 'control', label: '控件尺寸' },
];

/** 分组顺序即展示顺序；tokenKeys 顺序沿用 STYLE_SET_TOKEN_KEYS */
export const TOKEN_GROUPS: TokenGroupDef[] = GROUP_DEFS.map((group) => ({
  ...group,
  tokenKeys: STYLE_SET_TOKEN_KEYS.filter((key) => TOKEN_CATALOG[key].group === group.id),
}));

export const TOKEN_GROUP_LABELS: Record<TokenGroupId, string> = Object.fromEntries(
  GROUP_DEFS.map((group) => [group.id, group.label]),
) as Record<TokenGroupId, string>;

/** 完整核心 token（浅色 / 深色默认值） */
export type CoreTokens = Record<StyleSetTokenKey, string>;

export const lightTokens: CoreTokens = Object.fromEntries(
  STYLE_SET_TOKEN_KEYS.map((key) => [key, TOKEN_CATALOG[key].defaultLight]),
) as CoreTokens;

export const darkTokens: CoreTokens = Object.fromEntries(
  STYLE_SET_TOKEN_KEYS.map((key) => [key, TOKEN_CATALOG[key].defaultDark]),
) as CoreTokens;

/** 某模式下的基础 token */
export function getBaseTokens(mode: StyleSetMode): CoreTokens {
  return mode === 'dark' ? darkTokens : lightTokens;
}

export interface TokenSelectOption {
  label: string;
  value: string;
  group: TokenGroupId;
  groupLabel: string;
  key: StyleSetTokenKey;
  type: StyleSetTokenType;
}

export interface TokenOptionFilter {
  /** 只返回这些类型；不传表示全部 */
  types?: StyleSetTokenType[];
  /** 排除这些分组（如通用样式选择器排除 effect） */
  excludeGroups?: TokenGroupId[];
}

/**
 * Token 选择器选项：值为 `var(--token)`，标签为 `分组 · 中文名`。
 * 分组信息保留在字段上，供 ElOptionGroup 使用。
 */
export function getTokenOptions(filter: TokenOptionFilter = {}): TokenSelectOption[] {
  const types = filter.types ? new Set(filter.types) : null;
  const excludeGroups = filter.excludeGroups ? new Set(filter.excludeGroups) : null;
  const options: TokenSelectOption[] = [];
  TOKEN_GROUPS.forEach((group) => {
    if (excludeGroups?.has(group.id)) return;
    group.tokenKeys.forEach((key) => {
      const def = TOKEN_CATALOG[key];
      if (types && !types.has(def.type)) return;
      options.push({
        label: `${group.label} · ${def.label}`,
        value: `var(${key})`,
        group: group.id,
        groupLabel: group.label,
        key,
        type: def.type,
      });
    });
  });
  return options;
}

/** 按分组返回 Token 选项（ElOptionGroup 数据源） */
export function getTokenOptionGroups(filter: TokenOptionFilter = {}): Array<{
  label: string;
  options: TokenSelectOption[];
}> {
  const groups = new Map<string, TokenSelectOption[]>();
  getTokenOptions(filter).forEach((option) => {
    const list = groups.get(option.groupLabel) || [];
    list.push(option);
    groups.set(option.groupLabel, list);
  });
  return Array.from(groups.entries()).map(([label, options]) => ({ label, options }));
}
