import type { StyleSetTokenKey } from './styleSet';

export type EffectType = 'ripple' | 'glowBorder' | 'hoverLift' | 'sheen' | 'spotlight' | 'pulseGlow';

/** 展示顺序与注册顺序；编辑器效果面板按此顺序生成添加入口 */
export const EFFECT_TYPES: readonly EffectType[] = [
  'ripple',
  'glowBorder',
  'hoverLift',
  'sheen',
  'spotlight',
  'pulseGlow',
];

/** 外观参数 token，key 必须以 `--effect-` 开头 */
export type EffectTokenKey = Extract<StyleSetTokenKey, `--effect-${string}`>;

export type EffectTokenType = 'color' | 'length' | 'number' | 'select';

export interface EffectTokenDef {
  key: EffectTokenKey;
  label: string;
  type: EffectTokenType;
  defaultLight: string;
  defaultDark: string;
  options?: readonly string[];
}

/** 效果 token 单一事实来源；放 types 供 tokenCatalog 与运行时共用，避免默认值两处漂移 */
export const EFFECT_TOKEN_DEFS = [
  {
    key: '--effect-ripple-color',
    label: '水波纹颜色',
    type: 'color',
    defaultLight: '#000000',
    defaultDark: '#ffffff',
  },
  {
    key: '--effect-ripple-opacity',
    label: '水波纹不透明度',
    type: 'number',
    defaultLight: '0.16',
    defaultDark: '0.24',
  },
  {
    key: '--effect-ripple-duration',
    label: '水波纹时长',
    type: 'length',
    defaultLight: '500ms',
    defaultDark: '500ms',
  },
  {
    key: '--effect-ripple-easing',
    label: '水波纹缓动',
    type: 'select',
    defaultLight: 'cubic-bezier(0.2, 0, 0.2, 1)',
    defaultDark: 'cubic-bezier(0.2, 0, 0.2, 1)',
    options: ['ease-out', 'ease-in-out', 'linear', 'cubic-bezier(0.2, 0, 0.2, 1)'],
  },
  {
    key: '--effect-ripple-scale',
    label: '水波纹扩散倍数',
    type: 'number',
    defaultLight: '2.4',
    defaultDark: '2.4',
  },
  {
    key: '--effect-glow-color',
    label: '流光主色',
    type: 'color',
    defaultLight: '#3185dc',
    defaultDark: '#4a9eff',
  },
  {
    key: '--effect-glow-color-secondary',
    label: '流光辅色',
    type: 'color',
    defaultLight: '#82bcff',
    defaultDark: '#66adff',
  },
  {
    key: '--effect-glow-width',
    label: '流光宽度',
    type: 'length',
    defaultLight: '2px',
    defaultDark: '2px',
  },
  {
    key: '--effect-glow-blur',
    label: '流光模糊',
    type: 'length',
    defaultLight: '6px',
    defaultDark: '6px',
  },
  {
    key: '--effect-glow-opacity',
    label: '流光不透明度',
    type: 'number',
    defaultLight: '0.9',
    defaultDark: '0.9',
  },
  {
    key: '--effect-glow-duration',
    label: '流光周期',
    type: 'length',
    defaultLight: '3s',
    defaultDark: '3s',
  },
  {
    key: '--effect-glow-easing',
    label: '流光缓动',
    type: 'select',
    defaultLight: 'linear',
    defaultDark: 'linear',
    options: ['linear', 'ease-in-out', 'ease-out'],
  },
  {
    key: '--effect-lift-distance',
    label: '抬升距离',
    type: 'length',
    defaultLight: '4px',
    defaultDark: '4px',
  },
  {
    key: '--effect-lift-shadow-color',
    label: '抬升投影颜色',
    type: 'color',
    defaultLight: '#0f172a',
    defaultDark: '#000000',
  },
  {
    key: '--effect-lift-duration',
    label: '抬升时长',
    type: 'length',
    defaultLight: '240ms',
    defaultDark: '240ms',
  },
  {
    key: '--effect-lift-easing',
    label: '抬升缓动',
    type: 'select',
    defaultLight: 'cubic-bezier(0.2, 0, 0.2, 1)',
    defaultDark: 'cubic-bezier(0.2, 0, 0.2, 1)',
    options: ['ease-out', 'ease-in-out', 'cubic-bezier(0.2, 0, 0.2, 1)'],
  },
  {
    key: '--effect-sheen-color',
    label: '扫光颜色',
    type: 'color',
    defaultLight: '#ffffff',
    defaultDark: '#ffffff',
  },
  {
    key: '--effect-sheen-opacity',
    label: '扫光不透明度',
    type: 'number',
    defaultLight: '0.35',
    defaultDark: '0.28',
  },
  {
    key: '--effect-sheen-duration',
    label: '扫光时长',
    type: 'length',
    defaultLight: '700ms',
    defaultDark: '700ms',
  },
  {
    key: '--effect-sheen-easing',
    label: '扫光缓动',
    type: 'select',
    defaultLight: 'ease-out',
    defaultDark: 'ease-out',
    options: ['ease-out', 'ease-in-out', 'linear'],
  },
  {
    key: '--effect-spotlight-color',
    label: '光斑颜色',
    type: 'color',
    defaultLight: '#3185dc',
    defaultDark: '#4a9eff',
  },
  {
    key: '--effect-spotlight-opacity',
    label: '光斑不透明度',
    type: 'number',
    defaultLight: '0.18',
    defaultDark: '0.24',
  },
  {
    key: '--effect-spotlight-radius',
    label: '光斑半径',
    type: 'length',
    defaultLight: '180px',
    defaultDark: '180px',
  },
  {
    key: '--effect-spotlight-duration',
    label: '光斑渐显时长',
    type: 'length',
    defaultLight: '180ms',
    defaultDark: '180ms',
  },
  {
    key: '--effect-pulse-color',
    label: '光晕颜色',
    type: 'color',
    defaultLight: '#3185dc',
    defaultDark: '#4a9eff',
  },
  {
    key: '--effect-pulse-blur',
    label: '光晕模糊',
    type: 'length',
    defaultLight: '18px',
    defaultDark: '18px',
  },
  {
    key: '--effect-pulse-spread',
    label: '光晕扩散',
    type: 'length',
    defaultLight: '2px',
    defaultDark: '2px',
  },
  {
    key: '--effect-pulse-opacity',
    label: '光晕不透明度',
    type: 'number',
    defaultLight: '0.55',
    defaultDark: '0.7',
  },
  {
    key: '--effect-pulse-duration',
    label: '光晕周期',
    type: 'length',
    defaultLight: '2.4s',
    defaultDark: '2.4s',
  },
  {
    key: '--effect-pulse-easing',
    label: '光晕缓动',
    type: 'select',
    defaultLight: 'ease-in-out',
    defaultDark: 'ease-in-out',
    options: ['ease-in-out', 'ease', 'linear'],
  },
] as const satisfies readonly EffectTokenDef[];

export const EFFECT_TOKEN_KEYS: readonly EffectTokenKey[] = EFFECT_TOKEN_DEFS.map((def) => def.key);

export function isEffectTokenKey(key: string): key is EffectTokenKey {
  return EFFECT_TOKEN_KEYS.includes(key as EffectTokenKey);
}

interface EffectConfigBase {
  /** 默认 true；false 时保留配置但不播放 */
  enabled?: boolean;
  /** 覆盖单个 effect token，key 必须是 --effect-* */
  tokens?: Partial<Record<EffectTokenKey, string>>;
}

export interface RippleEffectConfig extends EffectConfigBase {
  type: 'ripple';
  /** 首期固定 pointerdown（含键盘 Enter/Space） */
  trigger?: 'pointerdown';
}

export interface GlowBorderEffectConfig extends EffectConfigBase {
  type: 'glowBorder';
  /** 默认 always */
  trigger?: 'always' | 'hover';
}

export interface HoverLiftEffectConfig extends EffectConfigBase {
  type: 'hoverLift';
  /** 悬停效果，固定 hover */
  trigger?: 'hover';
}

export interface SheenEffectConfig extends EffectConfigBase {
  type: 'sheen';
  /** 悬停效果，固定 hover */
  trigger?: 'hover';
}

export interface SpotlightEffectConfig extends EffectConfigBase {
  type: 'spotlight';
  /** 悬停跟随指针，固定 hover */
  trigger?: 'hover';
}

export interface PulseGlowEffectConfig extends EffectConfigBase {
  type: 'pulseGlow';
  /** 默认 always */
  trigger?: 'always' | 'hover';
}

export type EffectConfig =
  | RippleEffectConfig
  | GlowBorderEffectConfig
  | HoverLiftEffectConfig
  | SheenEffectConfig
  | SpotlightEffectConfig
  | PulseGlowEffectConfig;

/** 效果预设元信息：编辑器效果面板与运行时共同消费 */
export const EFFECT_PRESET_META: Record<EffectType, { label: string; tokenKeys: EffectTokenKey[] }> = {
  ripple: {
    label: '点击水波纹',
    tokenKeys: [
      '--effect-ripple-color',
      '--effect-ripple-opacity',
      '--effect-ripple-duration',
      '--effect-ripple-easing',
      '--effect-ripple-scale',
    ],
  },
  glowBorder: {
    label: '边框流光',
    tokenKeys: [
      '--effect-glow-color',
      '--effect-glow-color-secondary',
      '--effect-glow-width',
      '--effect-glow-blur',
      '--effect-glow-opacity',
      '--effect-glow-duration',
      '--effect-glow-easing',
    ],
  },
  hoverLift: {
    label: '悬浮抬升',
    tokenKeys: [
      '--effect-lift-distance',
      '--effect-lift-shadow-color',
      '--effect-lift-duration',
      '--effect-lift-easing',
    ],
  },
  sheen: {
    label: '悬浮扫光',
    tokenKeys: ['--effect-sheen-color', '--effect-sheen-opacity', '--effect-sheen-duration', '--effect-sheen-easing'],
  },
  spotlight: {
    label: '指针光斑',
    tokenKeys: [
      '--effect-spotlight-color',
      '--effect-spotlight-opacity',
      '--effect-spotlight-radius',
      '--effect-spotlight-duration',
    ],
  },
  pulseGlow: {
    label: '呼吸光晕',
    tokenKeys: [
      '--effect-pulse-color',
      '--effect-pulse-blur',
      '--effect-pulse-spread',
      '--effect-pulse-opacity',
      '--effect-pulse-duration',
      '--effect-pulse-easing',
    ],
  },
};

export function isEffectType(type: string): type is EffectType {
  return (EFFECT_TYPES as readonly string[]).includes(type);
}
