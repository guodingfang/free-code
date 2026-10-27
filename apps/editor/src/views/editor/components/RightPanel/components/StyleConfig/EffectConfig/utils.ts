import { EFFECT_TOKEN_DEFS } from '@free-code/types';
import type { EffectConfig, EffectType } from '@free-code/types';

export const TOKEN_DEF_MAP = new Map(EFFECT_TOKEN_DEFS.map((def) => [def.key, def]));

export const createEffectConfig = (type: EffectType): EffectConfig =>
  type === 'ripple'
    ? { type: 'ripple', enabled: true, trigger: 'pointerdown' }
    : { type: 'glowBorder', enabled: true, trigger: 'always' };

export const cloneEffects = (effects: EffectConfig[]): EffectConfig[] =>
  effects.map((effect) => ({ ...effect, tokens: effect.tokens ? { ...effect.tokens } : undefined }));
