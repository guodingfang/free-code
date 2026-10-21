import type { EffectType } from '@free-code/types';
import type { EffectPreset } from './types';
import ripplePreset from './ripple';
import glowBorderPreset from './glowBorder';

/** 效果注册表：新增类型必须登记，未知类型只告警一次并跳过 */
export const effectRegistry: Record<EffectType, EffectPreset> = {
  ripple: ripplePreset,
  glowBorder: glowBorderPreset,
};

export const effectPresets: EffectPreset[] = Object.values(effectRegistry);
