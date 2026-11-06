import type { EffectPreset, EffectContext, EffectInstance, ResolvedEffectConfig } from './types';
import { applyTokenOverrides, clearTokenOverrides, parseCssTime, readEffectToken } from './token';
import { acquireHostStyles, createEffectLayer, isUnpositionableTarget, releaseHostStyles } from './hostStyles';

const HOST_ATTR = 'data-effect-pulse';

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

function createPulseLayer(config: ResolvedEffectConfig, forceAlways = false): HTMLSpanElement {
  const triggerClass = forceAlways || config.trigger === 'always' ? 'fc-pulse-glow--always' : 'fc-pulse-glow--hover';
  const layer = createEffectLayer(`fc-pulse-glow ${triggerClass}`);
  applyTokenOverrides(layer, config);
  return layer;
}

/**
 * 呼吸光晕：外层加内层 box-shadow 一起呼吸。
 * 同时画外发光与内发光，宿主 `overflow:hidden` 时外发光被裁掉仍有内层可见。
 */
const pulseGlowPreset: EffectPreset = {
  type: 'pulseGlow',
  label: '呼吸光晕',
  tokenDefaults: {
    '--effect-pulse-color': '#3185dc',
    '--effect-pulse-blur': '18px',
    '--effect-pulse-spread': '2px',
    '--effect-pulse-opacity': '0.55',
    '--effect-pulse-duration': '2.4s',
    '--effect-pulse-easing': 'ease-in-out',
  },
  mount(target: HTMLElement, config: ResolvedEffectConfig): EffectInstance {
    if (isUnpositionableTarget(target)) {
      console.warn('[vEffect] pulseGlow 跳过 display:contents / inline 的根元素:', target);
      return { destroy: () => undefined };
    }

    acquireHostStyles(target, { isolate: true });
    const layer = createPulseLayer(config);
    target.appendChild(layer);

    const hadAttr = target.getAttribute(HOST_ATTR);
    if (config.trigger === 'hover') target.setAttribute(HOST_ATTR, 'hover');

    return {
      destroy: () => {
        if (config.trigger === 'hover') {
          if (hadAttr === null) target.removeAttribute(HOST_ATTR);
          else target.setAttribute(HOST_ATTR, hadAttr);
        }
        clearTokenOverrides(layer, config);
        layer.remove();
        releaseHostStyles(target);
      },
    };
  },
  playOnce(target: HTMLElement, config: ResolvedEffectConfig, context: EffectContext): void {
    if (isUnpositionableTarget(target)) return;
    stopPlay(target);
    acquireHostStyles(target, { isolate: true });
    const layer = createPulseLayer(config, true);
    target.appendChild(layer);
    const duration = parseCssTime(readEffectToken(layer, '--effect-pulse-duration', config, '2.4s'), 2400);
    const timer = window.setTimeout(
      () => stopPlay(target),
      Math.max(context.prefersReducedMotion() ? 900 : duration, 900) + 200,
    );
    playStateMap.set(target, { layer, timer });
  },
};

export default pulseGlowPreset;
