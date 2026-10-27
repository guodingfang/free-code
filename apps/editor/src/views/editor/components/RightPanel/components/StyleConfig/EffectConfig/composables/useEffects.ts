import { computed } from 'vue';
import type { ComputedRef } from 'vue';
import { EFFECT_PRESET_META } from '@free-code/types';
import type { EffectConfig, EffectTokenKey, EffectType } from '@free-code/types';
import { playEffectOnce } from '@free-code/components';
import { useEditorStore } from '@free-code/store';
import { confirmDelete } from '@/utils/confirm';
import { cloneEffects, createEffectConfig } from '../utils';

/** 元素交互效果列表的读写（面板壳与效果卡片共用） */
export interface EffectsApi {
  effects: ComputedRef<EffectConfig[]>;
  usedTypes: ComputedRef<Set<string>>;
  addEffect: (type: EffectType) => void;
  patchEffect: (index: number, patch: Partial<EffectConfig>) => void;
  setTokenOverride: (index: number, key: EffectTokenKey, value: string) => void;
  playEffect: (effect: EffectConfig) => void;
  handleEffectCommand: (command: string, effectIndex: number) => Promise<void>;
}

/**
 * 元素交互效果：水波纹 / 边框流光。
 * 只写 `config.effects`，播放时机由渲染层的 `vEffect` 决定（编辑态关闭、预览态开启）。
 */
export function useEffects(): EffectsApi {
  const editorStore = useEditorStore();

  const effects = computed<EffectConfig[]>(() => {
    const configured = editorStore.selectElementMap?.config.effects;
    return Array.isArray(configured) ? configured : [];
  });

  const usedTypes = computed(() => new Set(effects.value.map((effect) => effect.type)));

  const updateEffects = (nextEffects: EffectConfig[]) => {
    const elementId = editorStore.selectedElement?.id;
    if (!elementId) return;
    editorStore.setElementEffects(elementId, nextEffects.length ? nextEffects : undefined);
  };

  const addEffect = (type: EffectType) => {
    if (usedTypes.value.has(type)) return;
    updateEffects([...cloneEffects(effects.value), createEffectConfig(type)]);
  };

  const removeEffect = (index: number) => {
    const nextEffects = cloneEffects(effects.value);
    nextEffects.splice(index, 1);
    updateEffects(nextEffects);
  };

  const moveEffect = (index: number, offset: number) => {
    const targetIndex = index + offset;
    if (targetIndex < 0 || targetIndex >= effects.value.length) return;
    const nextEffects = cloneEffects(effects.value);
    [nextEffects[index], nextEffects[targetIndex]] = [nextEffects[targetIndex], nextEffects[index]];
    updateEffects(nextEffects);
  };

  const patchEffect = (index: number, patch: Partial<EffectConfig>) => {
    const nextEffects = cloneEffects(effects.value);
    nextEffects[index] = { ...nextEffects[index], ...patch } as EffectConfig;
    updateEffects(nextEffects);
  };

  const setTokenOverride = (index: number, key: EffectTokenKey, value: string) => {
    const nextEffects = cloneEffects(effects.value);
    const tokens: Partial<Record<EffectTokenKey, string>> = { ...(nextEffects[index].tokens || {}) };
    if (value) tokens[key] = value;
    else delete tokens[key];
    nextEffects[index].tokens = Object.keys(tokens).length ? tokens : undefined;
    updateEffects(nextEffects);
  };

  const playEffect = (effect: EffectConfig) => {
    const elementId = editorStore.selectedElement?.id;
    if (!elementId) return;
    const target = document.querySelector(`[data-id="${CSS.escape(elementId)}"]`);
    if (target instanceof HTMLElement) playEffectOnce(target, effect);
  };

  const handleEffectCommand = async (command: string, effectIndex: number) => {
    if (command === 'up') moveEffect(effectIndex, -1);
    else if (command === 'down') moveEffect(effectIndex, 1);
    else if (command === 'remove') {
      const effect = effects.value[effectIndex];
      if (!effect) return;
      const ok = await confirmDelete(`确定删除「${EFFECT_PRESET_META[effect.type].label}」效果吗？`);
      if (!ok) return;
      removeEffect(effectIndex);
    }
  };

  return { effects, usedTypes, addEffect, patchEffect, setTokenOverride, playEffect, handleEffectCommand };
}
