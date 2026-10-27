import { ref } from 'vue';
import type { Ref } from 'vue';
import { INTERACTIVE_SELECTOR, PAN_DRAG_THRESHOLD } from './constants';
import type { AnchorPoint } from './geometry';

export interface PanGestureApi {
  isPanning: Ref<boolean>;
  isSpaceHeld: Ref<boolean>;
  isPointerPressed: Ref<boolean>;
  handlePointerDown: (event: PointerEvent) => void;
  handlePointerMove: (event: PointerEvent) => void;
  handlePointerUp: (event: PointerEvent) => void;
  handlePointerCancel: () => void;
  handleKeydown: (event: KeyboardEvent) => void;
  handleKeyup: (event: KeyboardEvent) => void;
  handleWindowBlur: () => void;
  consumeSuppressedClick: () => boolean;
}

export interface PanGestureOptions {
  getStage: () => HTMLElement | null;
  readPan: () => AnchorPoint;
  writePan: (panX: number, panY: number) => void;
  clampPan: () => void;
}

export const asElement = (target: EventTarget | null): Element | null => (target instanceof Element ? target : null);

export const matchesInteractive = (target: EventTarget | null) => !!asElement(target)?.closest(INTERACTIVE_SELECTOR);

/**
 * 画布指针手势：平移、空格抓手、按下阈值与拖动尾随 click 的抑制。
 * 只读写外部传入的平移值，不关心缩放与尺寸。
 */
export function usePanGesture(options: PanGestureOptions): PanGestureApi {
  const isPanning = ref(false);
  /** 空格按住 = 临时抓手模式，左键也可以拖动画布 */
  const isSpaceHeld = ref(false);
  /** 指针已按下（含尚未越过拖动阈值的那一段），用于临时禁止框选 */
  const isPointerPressed = ref(false);

  let activePointerId: number | null = null;
  /** 左键在空白处按下、还没越过拖动阈值：越界前不动画布，点击照常生效 */
  let pendingPointer: AnchorPoint | null = null;
  let pressOrigin: AnchorPoint = { x: 0, y: 0 };
  let panOrigin: AnchorPoint = { x: 0, y: 0 };
  /** 拖动结束后浏览器还会补一个 click，用这个标记让画布点击逻辑跳过它 */
  let suppressNextClick = false;

  const startPan = (event: PointerEvent) => {
    activePointerId = event.pointerId;
    pressOrigin = { x: event.clientX, y: event.clientY };
    const pan = options.readPan();
    panOrigin = { x: pan.x, y: pan.y };
    pendingPointer = null;
    isPanning.value = true;
    isPointerPressed.value = true;
    // 捕获指针：拖出舞台后仍能继续平移，松手也收得到
    options.getStage()?.setPointerCapture(event.pointerId);
    event.preventDefault();
  };

  const handlePointerDown = (event: PointerEvent) => {
    // 中键 / 空格 + 左键：任何位置都能拖动画布
    if (event.button === 1 || (event.button === 0 && isSpaceHeld.value)) {
      startPan(event);
      return;
    }
    if (event.button !== 0) return;
    // 左键只在空白处按下才预备平移；组件、表单控件、工具栏按钮上的手势归它们自己
    if (matchesInteractive(event.target)) return;
    if (asElement(event.target)?.closest('[data-id]')) return;
    pendingPointer = { x: event.clientX, y: event.clientY };
    pressOrigin = { x: event.clientX, y: event.clientY };
    isPointerPressed.value = true;
  };

  const handlePointerMove = (event: PointerEvent) => {
    if (activePointerId === event.pointerId) {
      options.writePan(panOrigin.x + (event.clientX - pressOrigin.x), panOrigin.y + (event.clientY - pressOrigin.y));
      options.clampPan();
      return;
    }
    if (!pendingPointer) return;
    const distance = Math.hypot(event.clientX - pendingPointer.x, event.clientY - pendingPointer.y);
    if (distance < PAN_DRAG_THRESHOLD) return;
    // 越过阈值才真正接管指针：普通点击不会触发 setPointerCapture，选中不受影响
    startPan(event);
  };

  const resetPointer = () => {
    if (activePointerId !== null) {
      const stage = options.getStage();
      if (stage?.hasPointerCapture(activePointerId)) stage.releasePointerCapture(activePointerId);
      activePointerId = null;
    }
    pendingPointer = null;
    isPanning.value = false;
    isPointerPressed.value = false;
  };

  const handlePointerUp = (event: PointerEvent) => {
    if (pendingPointer) {
      // 没走够阈值：当作普通点击，交还给画布的选中逻辑
      resetPointer();
      return;
    }
    if (activePointerId !== event.pointerId) return;
    const moved = Math.hypot(event.clientX - pressOrigin.x, event.clientY - pressOrigin.y) > PAN_DRAG_THRESHOLD;
    if (moved) {
      // 拖动结束后浏览器仍会补发 click，不拦掉的话松手会误清空选中
      suppressNextClick = true;
      window.setTimeout(() => {
        suppressNextClick = false;
      }, 0);
    }
    resetPointer();
  };

  const handlePointerCancel = () => resetPointer();

  /** 供画布的点击逻辑消费：本次 click 是拖动尾巴，不该当作选中操作 */
  const consumeSuppressedClick = () => suppressNextClick;

  const handleKeydown = (event: KeyboardEvent) => {
    if (event.code !== 'Space' || event.repeat) return;
    // 焦点在按钮/输入框时空格有本身语义，不能抢
    if (matchesInteractive(event.target)) return;
    event.preventDefault();
    isSpaceHeld.value = true;
  };

  const handleKeyup = (event: KeyboardEvent) => {
    if (event.code !== 'Space') return;
    isSpaceHeld.value = false;
  };

  const handleWindowBlur = () => {
    // 切走窗口时收不到 keyup / pointerup，主动松手，避免回来还卡在抓手态
    isSpaceHeld.value = false;
    resetPointer();
  };

  return {
    isPanning,
    isSpaceHeld,
    isPointerPressed,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handlePointerCancel,
    handleKeydown,
    handleKeyup,
    handleWindowBlur,
    consumeSuppressedClick,
  };
}
