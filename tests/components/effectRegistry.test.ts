import { describe, expect, it } from 'vitest';
import {
  EFFECT_PRESET_META,
  EFFECT_TOKEN_DEFS,
  EFFECT_TYPES,
  isEffectTokenKey,
  isEffectType,
} from '../../packages/types/src/effect';
import { effectRegistry } from '../../packages/components/src/Effects/registry';

describe('effect catalog', () => {
  it('每个类型都有注册的预设与元信息', () => {
    EFFECT_TYPES.forEach((type) => {
      expect(effectRegistry[type], `缺少预设: ${type}`).toBeDefined();
      expect(EFFECT_PRESET_META[type], `缺少元信息: ${type}`).toBeDefined();
    });
    expect(Object.keys(effectRegistry).sort()).toEqual([...EFFECT_TYPES].sort());
    expect(Object.keys(EFFECT_PRESET_META).sort()).toEqual([...EFFECT_TYPES].sort());
  });

  it('预设的 type / label 与元信息一致', () => {
    EFFECT_TYPES.forEach((type) => {
      expect(effectRegistry[type].type).toBe(type);
      expect(effectRegistry[type].label).toBe(EFFECT_PRESET_META[type].label);
    });
  });

  it('元信息里的 token 都已登记，且预设给出了同源兜底值', () => {
    EFFECT_TYPES.forEach((type) => {
      const tokenKeys = EFFECT_PRESET_META[type].tokenKeys;
      expect(tokenKeys.length).toBeGreaterThan(0);
      tokenKeys.forEach((key) => {
        expect(isEffectTokenKey(key), `token 未登记: ${key}`).toBe(true);
        expect(effectRegistry[type].tokenDefaults[key], `缺少兜底值: ${type} / ${key}`).toBeTruthy();
      });
    });
  });

  it('token 定义不重复，且都以 --effect- 开头', () => {
    const keys = EFFECT_TOKEN_DEFS.map((def) => def.key);
    expect(new Set(keys).size).toBe(keys.length);
    keys.forEach((key) => expect(key.startsWith('--effect-')).toBe(true));
  });

  it('isEffectType 只接受已登记类型', () => {
    EFFECT_TYPES.forEach((type) => expect(isEffectType(type)).toBe(true));
    expect(isEffectType('happyClick')).toBe(false);
    expect(isEffectType('')).toBe(false);
  });
});
