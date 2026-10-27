/** 效果层样式：首次挂载时注入一次，全局共享 */

const STYLE_ELEMENT_ID = 'data-fc-effects';

const EFFECT_STYLES = `
/* ========== 水波纹 ========== */
.fc-ripple-layer {
  position: absolute;
  inset: 0;
  overflow: hidden;
  border-radius: inherit;
  pointer-events: none;
  z-index: 1;
}
.fc-ripple {
  position: absolute;
  border-radius: 50%;
  pointer-events: none;
  background: var(--effect-ripple-color, #000000);
  opacity: var(--effect-ripple-opacity, 0.16);
  transform: scale(0);
  will-change: transform, opacity;
  animation: fc-ripple-anim var(--effect-ripple-duration, 500ms) var(--effect-ripple-easing, cubic-bezier(0.2, 0, 0.2, 1)) forwards;
}
@keyframes fc-ripple-anim {
  to {
    transform: scale(1);
    opacity: 0;
  }
}

/* ========== 边框流光 ========== */
@property --fc-glow-angle {
  syntax: '<number>';
  inherits: false;
  initial-value: 0;
}
.fc-glow-border {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
  padding: var(--effect-glow-width, 2px);
  background: conic-gradient(
    from calc(var(--fc-glow-angle, 0) * 1deg),
    transparent 0deg,
    var(--effect-glow-color, #3185dc) 60deg,
    var(--effect-glow-color-secondary, #82bcff) 120deg,
    transparent 190deg,
    transparent 360deg
  );
  -webkit-mask:
    linear-gradient(#000 0 0) content-box,
    linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask:
    linear-gradient(#000 0 0) content-box,
    linear-gradient(#000 0 0);
  mask-composite: exclude;
  filter: blur(var(--effect-glow-blur, 6px));
  opacity: var(--fc-glow-current-opacity, var(--effect-glow-opacity, 0.9));
  transition: opacity var(--effect-glow-transition, 200ms) ease;
  z-index: 1;
}
.fc-glow-border--always {
  animation: fc-glow-rotate var(--effect-glow-duration, 3s) var(--effect-glow-easing, linear) infinite;
}
.fc-glow-border--hover {
  --fc-glow-current-opacity: 0;
}
/*
 * 悬浮触发：显隐与旋转都要挂到 hover 态上。
 * 之前只在 --always 上挂了动画，hover 态只切了不透明度 —— 边框能亮，但角度恒为初值，看起来「不动」。
 * 动画不放在基础类上：透明度为 0 时仍在逐帧重绘 conic-gradient（@property 自定义属性动画），
 * 页面上每个挂载了悬浮流光的元素都要白跑一次合成。
 */
[data-effect-glow='hover']:hover > .fc-glow-border--hover {
  --fc-glow-current-opacity: var(--effect-glow-opacity, 0.9);
  animation: fc-glow-rotate var(--effect-glow-duration, 3s) var(--effect-glow-easing, linear) infinite;
}
@keyframes fc-glow-rotate {
  to {
    --fc-glow-angle: 360;
  }
}

/* ========== 可访问性 ========== */
@media (prefers-reduced-motion: reduce) {
  .fc-ripple {
    animation-duration: 1ms;
  }
  .fc-glow-border--always {
    animation: none;
  }
  [data-effect-glow='hover']:hover > .fc-glow-border--hover {
    animation: none;
  }
}
`;

let injected = false;

export function ensureEffectStyles(): void {
  if (injected || typeof document === 'undefined') return;
  if (document.head.querySelector(`style[${STYLE_ELEMENT_ID}]`)) {
    injected = true;
    return;
  }
  const style = document.createElement('style');
  style.setAttribute(STYLE_ELEMENT_ID, '');
  style.textContent = EFFECT_STYLES;
  document.head.appendChild(style);
  injected = true;
}
