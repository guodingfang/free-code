import type { EffectPreset, EffectContext, EffectInstance, ResolvedEffectConfig } from './types';
import { applyTokenOverrides, clearTokenOverrides, readEffectNumber, readEffectToken } from './token';

const MAX_CONCURRENT = 4;
const warnedTargets = new WeakSet<HTMLElement>();

function isUnsupportedTarget(target: HTMLElement): boolean {
  if (warnedTargets.has(target)) return true;
  const display = getComputedStyle(target).display;
  if (display === 'inline' || display.startsWith('table')) {
    warnedTargets.add(target);
    console.warn('[vEffect] ripple 跳过 display:inline / table-* 的根元素:', target);
    return true;
  }
  return false;
}

interface PositionSnapshot {
  value: string;
  priority: string;
  applied: boolean;
}

function ensureRelativePosition(target: HTMLElement): PositionSnapshot {
  const computedPosition = getComputedStyle(target).position;
  if (computedPosition !== 'static') return { value: '', priority: '', applied: false };
  const snapshot: PositionSnapshot = {
    value: target.style.getPropertyValue('position'),
    priority: target.style.getPropertyPriority('position'),
    applied: true,
  };
  target.style.setProperty('position', 'relative');
  return snapshot;
}

function restorePosition(target: HTMLElement, snapshot: PositionSnapshot): void {
  if (!snapshot.applied) return;
  if (snapshot.value) target.style.setProperty('position', snapshot.value, snapshot.priority);
  else target.style.removeProperty('position');
}

function createLayer(target: HTMLElement): HTMLSpanElement {
  const layer = document.createElement('span');
  layer.className = 'fc-ripple-layer';
  layer.setAttribute('aria-hidden', 'true');
  target.appendChild(layer);
  return layer;
}

function playRipple(
  target: HTMLElement,
  layer: HTMLElement,
  config: ResolvedEffectConfig,
  context: EffectContext,
  clientX?: number,
  clientY?: number,
): void {
  if (context.prefersReducedMotion()) return;

  const rect = target.getBoundingClientRect();
  if (!rect.width && !rect.height) return;

  const scale = readEffectNumber(layer, '--effect-ripple-scale', config, 2.4);
  const diameter = Math.max(rect.width, rect.height) * Math.max(scale, 1);
  const centerX = clientX === undefined ? rect.left + rect.width / 2 : clientX;
  const centerY = clientY === undefined ? rect.top + rect.height / 2 : clientY;

  // 并发上限：超出时移除最早的一个
  while (layer.children.length >= MAX_CONCURRENT) {
    layer.firstElementChild?.remove();
  }

  const ripple = document.createElement('span');
  ripple.className = 'fc-ripple';
  ripple.style.width = `${diameter}px`;
  ripple.style.height = `${diameter}px`;
  ripple.style.left = `${centerX - rect.left - diameter / 2}px`;
  ripple.style.top = `${centerY - rect.top - diameter / 2}px`;
  // 把继承的 token 固化到本次动画上，避免动画中途主题变化导致闪变
  ripple.style.setProperty('--effect-ripple-color', readEffectToken(layer, '--effect-ripple-color', config, '#000000'));
  ripple.style.setProperty(
    '--effect-ripple-opacity',
    readEffectToken(layer, '--effect-ripple-opacity', config, '0.16'),
  );
  ripple.style.setProperty(
    '--effect-ripple-duration',
    readEffectToken(layer, '--effect-ripple-duration', config, '500ms'),
  );
  ripple.style.setProperty(
    '--effect-ripple-easing',
    readEffectToken(layer, '--effect-ripple-easing', config, 'cubic-bezier(0.2, 0, 0.2, 1)'),
  );

  const remove = () => ripple.remove();
  ripple.addEventListener('animationend', remove, { once: true });
  ripple.addEventListener('animationcancel', remove, { once: true });
  layer.appendChild(ripple);
}

const ripplePreset: EffectPreset = {
  type: 'ripple',
  label: '点击水波纹',
  tokenDefaults: {
    '--effect-ripple-color': '#000000',
    '--effect-ripple-opacity': '0.16',
    '--effect-ripple-duration': '500ms',
    '--effect-ripple-easing': 'cubic-bezier(0.2, 0, 0.2, 1)',
    '--effect-ripple-scale': '2.4',
  },
  mount(target: HTMLElement, config: ResolvedEffectConfig, context: EffectContext): EffectInstance {
    if (isUnsupportedTarget(target)) {
      return { destroy: () => undefined };
    }

    const layer = createLayer(target);
    applyTokenOverrides(layer, config);

    const positionSnapshot = ensureRelativePosition(target);
    const hadOwner = target.hasAttribute('data-effect-pointer-owner');
    target.setAttribute('data-effect-pointer-owner', '');

    const handlePointerDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      // 嵌套仲裁：只由最近的 owner 触发，不阻断事件冒泡
      const owner = (event.target as Element | null)?.closest('[data-effect-pointer-owner]');
      if (owner !== target) return;
      playRipple(target, layer, config, context, event.clientX, event.clientY);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      if (!target.contains(event.target as Node)) return;
      playRipple(target, layer, config, context);
    };

    target.addEventListener('pointerdown', handlePointerDown);
    target.addEventListener('keydown', handleKeyDown);

    return {
      play: () => playRipple(target, layer, config, context),
      destroy: () => {
        target.removeEventListener('pointerdown', handlePointerDown);
        target.removeEventListener('keydown', handleKeyDown);
        if (!hadOwner) target.removeAttribute('data-effect-pointer-owner');
        restorePosition(target, positionSnapshot);
        clearTokenOverrides(layer, config);
        layer.remove();
      },
    };
  },
  playOnce(target: HTMLElement, config: ResolvedEffectConfig, context: EffectContext): void {
    if (isUnsupportedTarget(target)) return;
    const layer = createLayer(target);
    applyTokenOverrides(layer, config);
    const positionSnapshot = ensureRelativePosition(target);
    playRipple(target, layer, config, context);
    const cleanup = () => {
      restorePosition(target, positionSnapshot);
      layer.remove();
    };
    const duration = readEffectToken(layer, '--effect-ripple-duration', config, '500ms');
    window.setTimeout(cleanup, Number.parseFloat(duration) + 50 || 550);
  },
};

export default ripplePreset;
