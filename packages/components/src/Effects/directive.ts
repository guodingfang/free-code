import { isEffectType, type EffectConfig, type EffectType } from '@free-code/types';
import type { ObjectDirective } from 'vue';
import { effectRegistry } from './registry';
import { ensureEffectStyles } from './styles';
import { prefersReducedMotion } from './token';
import type { EffectContext, EffectDirectiveValue, EffectInstance, ResolvedEffectConfig } from './types';

interface EffectState {
  signature: string;
  instances: EffectInstance[];
}

const stateMap = new WeakMap<HTMLElement, EffectState>();
const warnedTypes = new Set<string>();
const warnedRoots = new WeakSet<HTMLElement>();

function normalizeEffect(config: EffectConfig): ResolvedEffectConfig | null {
  if (!config || !isEffectType(config.type)) {
    if (config?.type && !warnedTypes.has(config.type)) {
      warnedTypes.add(config.type);
      console.warn(`[vEffect] 未知效果类型: ${config.type}`);
    }
    return null;
  }
  if (config.type === 'ripple') {
    return { ...config, enabled: config.enabled !== false, trigger: 'pointerdown' };
  }
  if (config.type === 'glowBorder' || config.type === 'pulseGlow') {
    return { ...config, enabled: config.enabled !== false, trigger: config.trigger === 'hover' ? 'hover' : 'always' };
  }
  return { ...config, enabled: config.enabled !== false, trigger: 'hover' };
}

/** 同类型效果只保留第一个，避免重复挂载监听与层 */
function resolveEffects(value: EffectDirectiveValue | undefined): ResolvedEffectConfig[] {
  if (!value?.effects?.length || value.enabled === false) return [];
  const byType = new Map<EffectType, ResolvedEffectConfig>();
  value.effects.forEach((config) => {
    const normalized = normalizeEffect(config);
    if (!normalized || !normalized.enabled) return;
    if (!byType.has(normalized.type)) byType.set(normalized.type, normalized);
  });
  return Array.from(byType.values());
}

function buildContext(target: HTMLElement): EffectContext {
  return {
    getToken: (key) => getComputedStyle(target).getPropertyValue(key).trim(),
    prefersReducedMotion,
  };
}

function destroyState(target: HTMLElement): void {
  const state = stateMap.get(target);
  if (!state) return;
  state.instances.forEach((instance) => {
    try {
      instance.destroy();
    } catch (error) {
      console.warn('[vEffect] 清理效果失败:', error);
    }
  });
  stateMap.delete(target);
}

function reconcile(target: HTMLElement, value: EffectDirectiveValue | undefined): void {
  if (!(target instanceof HTMLElement)) {
    if (!warnedRoots.has(target)) {
      warnedRoots.add(target);
      console.warn('[vEffect] 组件根不是元素节点（多根 / Fragment），指令不生效');
    }
    return;
  }

  const effects = resolveEffects(value);
  if (!effects.length) {
    destroyState(target);
    return;
  }

  const signature = JSON.stringify(effects);
  const current = stateMap.get(target);
  if (current?.signature === signature) return;

  destroyState(target);
  ensureEffectStyles();

  const context = buildContext(target);
  const instances: EffectInstance[] = [];
  effects.forEach((config) => {
    const preset = effectRegistry[config.type];
    if (!preset) return;
    try {
      instances.push(preset.mount(target, config, context));
    } catch (error) {
      console.warn(`[vEffect] 挂载效果 ${config.type} 失败:`, error);
    }
  });

  if (instances.length) stateMap.set(target, { signature, instances });
}

/**
 * 单次播放（编辑器「试玩」用）：不受 `enabled` 影响，也不接管后续生命周期。
 */
export function playEffectOnce(target: HTMLElement, config: EffectConfig): void {
  if (!(target instanceof HTMLElement) || !isEffectType(config.type)) return;
  const preset = effectRegistry[config.type];
  if (!preset?.playOnce) return;
  const normalized = normalizeEffect({ ...config, enabled: true });
  if (!normalized) return;
  ensureEffectStyles();
  try {
    preset.playOnce(target, normalized, buildContext(target));
  } catch (error) {
    console.warn(`[vEffect] 播放效果 ${config.type} 失败:`, error);
  }
}

/**
 * 元素交互效果指令。
 * 只要元素有 effect 配置就必须始终挂载（编辑态传 `enabled: false`）：
 * Vue 只在挂载时执行 mounted，条件式挂载会让「切到预览」不补跑。
 */
export const vEffect: ObjectDirective<HTMLElement, EffectDirectiveValue> = {
  mounted(target, binding) {
    reconcile(target, binding.value);
  },
  updated(target, binding) {
    reconcile(target, binding.value);
  },
  unmounted(target) {
    destroyState(target);
  },
};

export default vEffect;
