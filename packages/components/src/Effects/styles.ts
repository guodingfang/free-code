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

/* ========== 悬浮抬升 ========== */
.fc-hover-lift {
  transition:
    translate var(--effect-lift-duration, 240ms) var(--effect-lift-easing, cubic-bezier(0.2, 0, 0.2, 1)),
    box-shadow var(--effect-lift-duration, 240ms) var(--effect-lift-easing, cubic-bezier(0.2, 0, 0.2, 1));
}
.fc-hover-lift:hover {
  translate: 0 calc(-1 * var(--effect-lift-distance, 4px));
  box-shadow:
    0 calc(var(--effect-lift-distance, 4px) * 3) calc(var(--effect-lift-distance, 4px) * 6)
      color-mix(in srgb, var(--effect-lift-shadow-color, #0f172a) 22%, transparent);
}
.fc-hover-lift-play {
  animation: fc-hover-lift-play 600ms var(--effect-lift-easing, cubic-bezier(0.2, 0, 0.2, 1));
}
@keyframes fc-hover-lift-play {
  0%,
  100% {
    translate: 0 0;
  }
  40% {
    translate: 0 calc(-1 * var(--effect-lift-distance, 4px));
  }
}

/* ========== 悬浮扫光 ========== */
.fc-sheen-layer {
  position: absolute;
  inset: 0;
  overflow: hidden;
  border-radius: inherit;
  pointer-events: none;
  z-index: 1;
}
.fc-sheen-band {
  position: absolute;
  top: -40%;
  bottom: -40%;
  left: -60%;
  width: 40%;
  transform: skewX(-18deg);
  background: linear-gradient(
    100deg,
    transparent 0%,
    var(--effect-sheen-color, #ffffff) 50%,
    transparent 100%
  );
  opacity: var(--effect-sheen-opacity, 0.35);
  pointer-events: none;
}
/*
 * 只给 hover 态挂 animation：过渡反扫会在指针移出时把高光倒着扫回去。
 * animation 结束即回到 left:-60% 的不可见位置，重复悬停可重新触发。
 */
[data-effect-sheen]:hover > .fc-sheen-layer > .fc-sheen-band,
.fc-sheen-band--play {
  animation: fc-sheen-sweep var(--effect-sheen-duration, 700ms) var(--effect-sheen-easing, ease-out);
}
@keyframes fc-sheen-sweep {
  from {
    transform: translateX(0) skewX(-18deg);
  }
  to {
    /* band 宽 40%，450% 即图层宽度的 180%：从 -60% 扫到 120% */
    transform: translateX(450%) skewX(-18deg);
  }
}

/* ========== 指针光斑 ========== */
.fc-spotlight {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
  z-index: 1;
  background: radial-gradient(
    circle var(--effect-spotlight-radius, 180px) at var(--fc-spot-x, 50%) var(--fc-spot-y, 50%),
    var(--effect-spotlight-color, #3185dc) 0%,
    transparent 100%
  );
  opacity: 0;
  transition: opacity var(--effect-spotlight-duration, 180ms) ease;
}
[data-effect-spotlight]:hover > .fc-spotlight {
  opacity: var(--effect-spotlight-opacity, 0.18);
}
.fc-spotlight--play {
  opacity: var(--effect-spotlight-opacity, 0.18);
}

/* ========== 呼吸光晕 ========== */
.fc-pulse-glow {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
  z-index: 1;
  box-shadow:
    0 0 var(--effect-pulse-blur, 18px) var(--effect-pulse-spread, 2px) var(--effect-pulse-color, #3185dc),
    inset 0 0 var(--effect-pulse-blur, 18px) var(--effect-pulse-spread, 2px) var(--effect-pulse-color, #3185dc);
  opacity: 0;
}
.fc-pulse-glow--always {
  opacity: var(--effect-pulse-opacity, 0.55);
  animation: fc-pulse-breathe var(--effect-pulse-duration, 2.4s) var(--effect-pulse-easing, ease-in-out) infinite;
}
[data-effect-pulse='hover']:hover > .fc-pulse-glow--hover {
  animation: fc-pulse-breathe var(--effect-pulse-duration, 2.4s) var(--effect-pulse-easing, ease-in-out) infinite;
}
@keyframes fc-pulse-breathe {
  0%,
  100% {
    opacity: calc(var(--effect-pulse-opacity, 0.55) * 0.3);
  }
  50% {
    opacity: var(--effect-pulse-opacity, 0.55);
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
  .fc-hover-lift {
    transition: none;
  }
  .fc-hover-lift-play {
    animation: none;
  }
  [data-effect-sheen]:hover > .fc-sheen-layer > .fc-sheen-band,
  .fc-sheen-band--play {
    animation: none;
  }
  .fc-spotlight {
    transition: none;
  }
  .fc-pulse-glow--always,
  [data-effect-pulse='hover']:hover > .fc-pulse-glow--hover {
    animation: none;
    opacity: var(--effect-pulse-opacity, 0.55);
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
