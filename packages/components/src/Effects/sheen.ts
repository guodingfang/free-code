import type { EffectPreset, EffectContext, EffectInstance, ResolvedEffectConfig } from './types';
import { applyTokenOverrides, clearTokenOverrides, parseCssTime, readEffectToken } from './token';
import { acquireHostStyles, createEffectLayer, isUnpositionableTarget, releaseHostStyles } from './hostStyles';

const HOST_ATTR = 'data-effect-sheen';

interface PlayState {
  layer: HTMLSpanElement;
  timer: number;
}

const playStateMap = new WeakMap<HTMLElement, PlayState>();

function stopPlay(target: HTMLElement): void {
  const playing = playStateMap.get(target);
  if (!playing) return;
  playStateMap.delete(target);
  window.clearTimeout(playing.timer);
  playing.layer.remove();
  releaseHostStyles(target);
}

function createSheenLayer(config: ResolvedEffectConfig, playing = false): HTMLSpanElement {
  const layer = createEffectLayer('fc-sheen-layer');
  const band = createEffectLayer(playing ? 'fc-sheen-band fc-sheen-band--play' : 'fc-sheen-band');
  layer.appendChild(band);
  applyTokenOverrides(layer, config);
  return layer;
}

/**
 * 悬浮扫光：在裁剪层里横移一条斜向渐变带。
 * 用 hover 态挂 animation 而不是 transition，移出即复位，不会反向扫回。
 */
const sheenPreset: EffectPreset = {
  type: 'sheen',
  label: '悬浮扫光',
  tokenDefaults: {
    '--effect-sheen-color': '#ffffff',
    '--effect-sheen-opacity': '0.35',
    '--effect-sheen-duration': '700ms',
    '--effect-sheen-easing': 'ease-out',
  },
  mount(target: HTMLElement, config: ResolvedEffectConfig): EffectInstance {
    if (isUnpositionableTarget(target)) {
      console.warn('[vEffect] sheen 跳过 display:contents / inline 的根元素:', target);
      return { destroy: () => undefined };
    }

    acquireHostStyles(target, { isolate: true });
    const layer = createSheenLayer(config);
    target.appendChild(layer);

    const hadAttr = target.getAttribute(HOST_ATTR);
    target.setAttribute(HOST_ATTR, '');

    return {
      destroy: () => {
        if (hadAttr === null) target.removeAttribute(HOST_ATTR);
        else target.setAttribute(HOST_ATTR, hadAttr);
        clearTokenOverrides(layer, config);
        layer.remove();
        releaseHostStyles(target);
      },
    };
  },
  playOnce(target: HTMLElement, config: ResolvedEffectConfig, context: EffectContext): void {
    if (context.prefersReducedMotion() || isUnpositionableTarget(target)) return;
    stopPlay(target);
    acquireHostStyles(target, { isolate: true });
    const layer = createSheenLayer(config, true);
    target.appendChild(layer);
    const duration = parseCssTime(readEffectToken(layer, '--effect-sheen-duration', config, '700ms'), 700);
    const timer = window.setTimeout(() => stopPlay(target), Math.max(duration, 300) + 150);
    playStateMap.set(target, { layer, timer });
  },
};

export default sheenPreset;
