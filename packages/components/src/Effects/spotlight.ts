import type { EffectPreset, EffectContext, EffectInstance, ResolvedEffectConfig } from './types';
import { applyTokenOverrides, clearTokenOverrides, parseCssTime, readEffectToken } from './token';
import { acquireHostStyles, createEffectLayer, isUnpositionableTarget, releaseHostStyles } from './hostStyles';

const HOST_ATTR = 'data-effect-spotlight';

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

function createSpotlightLayer(config: ResolvedEffectConfig, playing = false): HTMLSpanElement {
  const layer = createEffectLayer(playing ? 'fc-spotlight fc-spotlight--play' : 'fc-spotlight');
  applyTokenOverrides(layer, config);
  return layer;
}

/**
 * 指针光斑：pointermove 只写百分比坐标变量，渐变由 CSS 渲染；
 * 不移动 DOM、不读写布局尺寸（除一次 rect），适合卡片 / 按钮。
 */
const spotlightPreset: EffectPreset = {
  type: 'spotlight',
  label: '指针光斑',
  tokenDefaults: {
    '--effect-spotlight-color': '#3185dc',
    '--effect-spotlight-opacity': '0.18',
    '--effect-spotlight-radius': '180px',
    '--effect-spotlight-duration': '180ms',
  },
  mount(target: HTMLElement, config: ResolvedEffectConfig): EffectInstance {
    if (isUnpositionableTarget(target)) {
      console.warn('[vEffect] spotlight 跳过 display:contents / inline 的根元素:', target);
      return { destroy: () => undefined };
    }

    acquireHostStyles(target, { isolate: true });
    const layer = createSpotlightLayer(config);
    target.appendChild(layer);

    const hadAttr = target.getAttribute(HOST_ATTR);
    target.setAttribute(HOST_ATTR, '');

    const handlePointerMove = (event: PointerEvent) => {
      const rect = target.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = ((event.clientX - rect.left) / rect.width) * 100;
      const y = ((event.clientY - rect.top) / rect.height) * 100;
      layer.style.setProperty('--fc-spot-x', `${x.toFixed(2)}%`);
      layer.style.setProperty('--fc-spot-y', `${y.toFixed(2)}%`);
    };

    target.addEventListener('pointermove', handlePointerMove, { passive: true });

    return {
      destroy: () => {
        target.removeEventListener('pointermove', handlePointerMove);
        if (hadAttr === null) target.removeAttribute(HOST_ATTR);
        else target.setAttribute(HOST_ATTR, hadAttr);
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
    const layer = createSpotlightLayer(config, true);
    target.appendChild(layer);
    const duration = parseCssTime(readEffectToken(layer, '--effect-spotlight-duration', config, '180ms'), 180);
    const timer = window.setTimeout(
      () => stopPlay(target),
      Math.max(context.prefersReducedMotion() ? 600 : duration + 600, 800),
    );
    playStateMap.set(target, { layer, timer });
  },
};

export default spotlightPreset;
