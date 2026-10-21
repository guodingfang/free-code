import { EFFECT_TOKEN_DEFS, type EffectTokenKey } from '@free-code/types';

/** 效果 token 的浅色默认值（与 tokenCatalog 同源，供无 Provider 场景兜底） */
export const effectTokenDefaults: Partial<Record<EffectTokenKey, string>> = Object.fromEntries(
  EFFECT_TOKEN_DEFS.map((def) => [def.key, def.defaultLight]),
) as Partial<Record<EffectTokenKey, string>>;
