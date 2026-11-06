import type { EffectPreset, EffectContext, EffectInstance, ResolvedEffectConfig } from './types';
import { applyTokenOverrides, clearTokenOverrides } from './token';
import { isUnpositionableTarget } from './hostStyles';

const LIFT_CLASS = 'fc-hover-lift';
const PLAY_CLASS = 'fc-hover-lift-play';

const playTimers = new WeakMap<HTMLElement, number>();

function stopPlay(target: HTMLElement): void {
  const timer = playTimers.get(target);
  if (timer !== undefined) window.clearTimeout(timer);
  playTimers.delete(target);
  target.classList.remove(PLAY_CLASS);
}

/**
 * 悬浮抬升：用独立的 `translate` 属性而不是 `transform`，
 * 避免覆盖宿主自己（或组件抛出的）内联 transform。
 */
const hoverLiftPreset: EffectPreset = {
  type: 'hoverLift',
  label: '悬浮抬升',
  tokenDefaults: {
    '--effect-lift-distance': '4px',
    '--effect-lift-shadow-color': '#0f172a',
    '--effect-lift-duration': '240ms',
    '--effect-lift-easing': 'cubic-bezier(0.2, 0, 0.2, 1)',
  },
  mount(target: HTMLElement, config: ResolvedEffectConfig): EffectInstance {
    if (isUnpositionableTarget(target)) {
      console.warn('[vEffect] hoverLift 跳过 display:contents / inline 的根元素:', target);
      return { destroy: () => undefined };
    }

    target.classList.add(LIFT_CLASS);
    applyTokenOverrides(target, config);

    return {
      destroy: () => {
        clearTokenOverrides(target, config);
        target.classList.remove(LIFT_CLASS);
      },
    };
  },
  playOnce(target: HTMLElement, _config: ResolvedEffectConfig, context: EffectContext): void {
    if (context.prefersReducedMotion() || isUnpositionableTarget(target)) return;
    stopPlay(target);
    void target.offsetWidth;
    target.classList.add(PLAY_CLASS);
    playTimers.set(
      target,
      window.setTimeout(() => stopPlay(target), 700),
    );
  },
};

export default hoverLiftPreset;
