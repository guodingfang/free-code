import type { EffectPreset, EffectContext, EffectInstance, ResolvedEffectConfig } from './types';
import { applyTokenOverrides, clearTokenOverrides, readEffectToken } from './token';

interface StyleSnapshot {
  position: { value: string; priority: string; applied: boolean };
  isolation: { value: string; priority: string; applied: boolean };
}

function ensureHostStyles(target: HTMLElement): StyleSnapshot {
  const computed = getComputedStyle(target);
  const snapshot: StyleSnapshot = {
    position: { value: '', priority: '', applied: false },
    isolation: { value: '', priority: '', applied: false },
  };
  if (computed.position === 'static') {
    snapshot.position = {
      value: target.style.getPropertyValue('position'),
      priority: target.style.getPropertyPriority('position'),
      applied: true,
    };
    target.style.setProperty('position', 'relative');
  }
  if (computed.isolation !== 'isolate') {
    snapshot.isolation = {
      value: target.style.getPropertyValue('isolation'),
      priority: target.style.getPropertyPriority('isolation'),
      applied: true,
    };
    target.style.setProperty('isolation', 'isolate');
  }
  return snapshot;
}

function restoreHostStyles(target: HTMLElement, snapshot: StyleSnapshot): void {
  if (snapshot.position.applied) {
    if (snapshot.position.value)
      target.style.setProperty('position', snapshot.position.value, snapshot.position.priority);
    else target.style.removeProperty('position');
  }
  if (snapshot.isolation.applied) {
    if (snapshot.isolation.value)
      target.style.setProperty('isolation', snapshot.isolation.value, snapshot.isolation.priority);
    else target.style.removeProperty('isolation');
  }
}

function createGlowLayer(target: HTMLElement, config: ResolvedEffectConfig): HTMLSpanElement {
  const layer = document.createElement('span');
  layer.className =
    config.trigger === 'hover' ? 'fc-glow-border fc-glow-border--hover' : 'fc-glow-border fc-glow-border--always';
  layer.setAttribute('aria-hidden', 'true');
  target.appendChild(layer);
  return layer;
}

interface PlayState {
  layer: HTMLSpanElement;
  snapshot: StyleSnapshot;
  timer: number;
}

/** 试玩层的清理状态：每个宿主最多一层，重复试玩先清旧的 */
const playStateMap = new WeakMap<HTMLElement, PlayState>();

function stopPlay(target: HTMLElement): void {
  const playing = playStateMap.get(target);
  if (!playing) return;
  playStateMap.delete(target);
  window.clearTimeout(playing.timer);
  playing.layer.remove();
  restoreHostStyles(target, playing.snapshot);
}

/** CSS 时间值（3s / 800ms）→ 毫秒，解析失败用兜底值 */
function parseCssTime(value: string, fallback: number): number {
  const match = /^\s*(-?\d*\.?\d+)\s*(ms|s)?\s*$/i.exec(value);
  if (!match) return fallback;
  const amount = Number.parseFloat(match[1]);
  if (!Number.isFinite(amount)) return fallback;
  return match[2]?.toLowerCase() === 's' ? amount * 1000 : amount;
}

const glowBorderPreset: EffectPreset = {
  type: 'glowBorder',
  label: '边框流光',
  tokenDefaults: {
    '--effect-glow-color': '#3185dc',
    '--effect-glow-color-secondary': '#82bcff',
    '--effect-glow-width': '2px',
    '--effect-glow-blur': '6px',
    '--effect-glow-opacity': '0.9',
    '--effect-glow-duration': '3s',
    '--effect-glow-easing': 'linear',
  },
  mount(target: HTMLElement, config: ResolvedEffectConfig, context: EffectContext): EffectInstance {
    // 流光允许用在 inline / table-* 上（不依赖绝对坐标），但仍需真实盒子才能画出边框
    if (getComputedStyle(target).display === 'contents') {
      console.warn('[vEffect] glowBorder 跳过 display:contents 的根元素:', target);
      return { destroy: () => undefined };
    }

    const hostSnapshot = ensureHostStyles(target);
    const layer = createGlowLayer(target, config);
    applyTokenOverrides(layer, config);

    const hadHoverAttr = target.getAttribute('data-effect-glow');
    if (config.trigger === 'hover') target.setAttribute('data-effect-glow', 'hover');

    return {
      destroy: () => {
        if (config.trigger === 'hover') {
          if (hadHoverAttr === null) target.removeAttribute('data-effect-glow');
          else target.setAttribute('data-effect-glow', hadHoverAttr);
        }
        clearTokenOverrides(layer, config);
        layer.remove();
        restoreHostStyles(target, hostSnapshot);
      },
    };
  },
  /** 试玩：临时叠一层常亮流光，跑完一个周期自动移除，不改动配置与既有挂载 */
  playOnce(target, config): void {
    if (config.type !== 'glowBorder' || getComputedStyle(target).display === 'contents') return;
    stopPlay(target);
    // 已有挂载时宿主已补好定位/层叠上下文，snapshot 里 applied 为 false，清理不会误还原
    const snapshot = ensureHostStyles(target);
    const layer = createGlowLayer(target, { ...config, trigger: 'always' });
    applyTokenOverrides(layer, config);
    const duration = parseCssTime(readEffectToken(layer, '--effect-glow-duration', config, '3s'), 3000);
    const timer = window.setTimeout(() => stopPlay(target), Math.max(duration, 400) + 200);
    playStateMap.set(target, { layer, snapshot, timer });
  },
};

export default glowBorderPreset;
