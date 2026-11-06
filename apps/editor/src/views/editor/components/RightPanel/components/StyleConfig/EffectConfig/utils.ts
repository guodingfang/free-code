import { EFFECT_TOKEN_DEFS } from '@free-code/types';
import type { EffectConfig, EffectType } from '@free-code/types';

export const TOKEN_DEF_MAP = new Map(EFFECT_TOKEN_DEFS.map((def) => [def.key, def]));

export const createEffectConfig = (type: EffectType): EffectConfig => {
  switch (type) {
    case 'ripple':
      return { type: 'ripple', enabled: true, trigger: 'pointerdown' };
    case 'glowBorder':
      return { type: 'glowBorder', enabled: true, trigger: 'always' };
    case 'hoverLift':
      return { type: 'hoverLift', enabled: true, trigger: 'hover' };
    case 'sheen':
      return { type: 'sheen', enabled: true, trigger: 'hover' };
    case 'spotlight':
      return { type: 'spotlight', enabled: true, trigger: 'hover' };
    case 'pulseGlow':
      return { type: 'pulseGlow', enabled: true, trigger: 'always' };
  }
};

export const cloneEffects = (effects: EffectConfig[]): EffectConfig[] =>
  effects.map((effect) => ({ ...effect, tokens: effect.tokens ? { ...effect.tokens } : undefined }));
