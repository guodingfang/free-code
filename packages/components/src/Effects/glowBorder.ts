import type { EffectPreset, EffectContext, EffectInstance, ResolvedEffectConfig } from './types';
import { applyTokenOverrides, clearTokenOverrides, readEffectToken, parseCssTime } from './token';
import { createEffectLayer, acquireHostStyles, releaseHostStyles } from './hostStyles';

function createGlowLayer(target: HTMLElement, config: ResolvedEffectConfig): HTMLSpanElement {
  const layer = createEffectLayer(
    config.trigger === 'hover' ? 'fc-glow-border fc-glow-border--hover' : 'fc-glow-border fc-glow-border--always',
  );
  target.appendChild(layer);
  return layer;
}

interface PlayState {
  layer: HTMLSpanElement;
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
  releaseHostStyles(target);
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

    acquireHostStyles(target, { isolate: true });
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
        releaseHostStyles(target);
      },
    };
  },
  /** 试玩：临时叠一层常亮流光，跑完一个周期自动移除，不改动配置与既有挂载 */
  playOnce(target, config): void {
    if (config.type !== 'glowBorder' || getComputedStyle(target).display === 'contents') return;
    stopPlay(target);
    acquireHostStyles(target, { isolate: true });
    const layer = createGlowLayer(target, { ...config, trigger: 'always' });
    applyTokenOverrides(layer, config);
    const duration = parseCssTime(readEffectToken(layer, '--effect-glow-duration', config, '3s'), 3000);
    const timer = window.setTimeout(() => stopPlay(target), Math.max(duration, 400) + 200);
    playStateMap.set(target, { layer, timer });
  },
};

export default glowBorderPreset;
