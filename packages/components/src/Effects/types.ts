import type {
  EffectConfig,
  EffectTokenKey,
  EffectType,
  GlowBorderEffectConfig,
  RippleEffectConfig,
} from '@free-code/types';

export type EffectTrigger = 'pointerdown' | 'always' | 'hover';

export type ResolvedEffectConfig =
  | (RippleEffectConfig & { enabled: boolean; trigger: 'pointerdown' })
  | (GlowBorderEffectConfig & { enabled: boolean; trigger: 'always' | 'hover' });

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
  /** 与 EFFECT_TOKEN_DEFS 同源的兜底值，供无 ThemeProvider 时使用 */
  tokenDefaults: Partial<Record<EffectTokenKey, string>>;
  /** 挂载并返回清理句柄 */
  mount: (target: HTMLElement, config: ResolvedEffectConfig, context: EffectContext) => EffectInstance;
  /** 编辑器「播放」按钮：即使 enabled=false 也能单次演示 */
  playOnce?: (target: HTMLElement, config: ResolvedEffectConfig, context: EffectContext) => void;
}

/** `vEffect` 指令的绑定值 */
export interface EffectDirectiveValue {
  effects?: EffectConfig[];
  /** 默认 true；编辑器编辑态传 false */
  enabled?: boolean;
}
