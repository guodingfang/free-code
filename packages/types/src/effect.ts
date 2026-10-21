import type { StyleSetTokenKey } from './styleSet';

/** 首期支持的效果类型 */
export type EffectType = 'ripple' | 'glowBorder';

/** 效果 token：只描述外观参数，key 必须以 `--effect-` 开头 */
export type EffectTokenKey = Extract<StyleSetTokenKey, `--effect-${string}`>;

export type EffectTokenType = 'color' | 'length' | 'number' | 'select';

export interface EffectTokenDef {
  key: EffectTokenKey;
  label: string;
  type: EffectTokenType;
  defaultLight: string;
  defaultDark: string;
  /** select 类型的可选项 */
  options?: readonly string[];
}

/**
 * 效果 token 的单一事实来源。
 *
 * 放在 types 而不是 components：`packages/components` 不能依赖 `@free-code/ui`，
 * 而 `tokenCatalog.ts` 与效果运行时都需要同一份默认值，避免两处漂移。
 */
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

export type EffectConfig = RippleEffectConfig | GlowBorderEffectConfig;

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
};

export function isEffectType(type: string): type is EffectType {
  return type === 'ripple' || type === 'glowBorder';
}
