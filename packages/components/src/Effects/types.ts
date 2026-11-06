import type {
  EffectConfig,
  EffectTokenKey,
  EffectType,
  GlowBorderEffectConfig,
  HoverLiftEffectConfig,
  PulseGlowEffectConfig,
  RippleEffectConfig,
  SheenEffectConfig,
  SpotlightEffectConfig,
} from '@free-code/types';

export type EffectTrigger = 'pointerdown' | 'always' | 'hover';

export type ResolvedEffectConfig =
  | (RippleEffectConfig & { enabled: boolean; trigger: 'pointerdown' })
  | (GlowBorderEffectConfig & { enabled: boolean; trigger: 'always' | 'hover' })
  | (HoverLiftEffectConfig & { enabled: boolean; trigger: 'hover' })
  | (SheenEffectConfig & { enabled: boolean; trigger: 'hover' })
  | (SpotlightEffectConfig & { enabled: boolean; trigger: 'hover' })
  | (PulseGlowEffectConfig & { enabled: boolean; trigger: 'always' | 'hover' });

export interface EffectContext {
  /** 读取当前作用域下的 token 值（getComputedStyle → 预设兜底由调用方处理） */
  getToken: (key: EffectTokenKey) => string;
  prefersReducedMotion: () => boolean;
}

export interface EffectInstance {
  update?: (config: ResolvedEffectConfig, context: EffectContext) => void;
  play?: () => void;
  destroy: () => void;
}

export interface EffectPreset {
  type: EffectType;
  label: string;
  tokenDefaults: Partial<Record<EffectTokenKey, string>>;
  mount: (target: HTMLElement, config: ResolvedEffectConfig, context: EffectContext) => EffectInstance;
  /** 编辑器「播放」按钮：即使 enabled=false 也能单次演示 */
  playOnce?: (target: HTMLElement, config: ResolvedEffectConfig, context: EffectContext) => void;
}

export interface EffectDirectiveValue {
  effects?: EffectConfig[];
  /** 默认 true；编辑器编辑态传 false */
  enabled?: boolean;
}
