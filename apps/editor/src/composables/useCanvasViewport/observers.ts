import { onBeforeUnmount, onMounted } from 'vue';

export interface ViewportListeners {
  getStage: () => HTMLElement | null;
  getCanvas: () => HTMLElement | null;
  measure: () => void;
  handleWheel: (event: WheelEvent) => void;
  handlePointerUp: (event: PointerEvent) => void;
  handlePointerCancel: () => void;
  handleKeydown: (event: KeyboardEvent) => void;
  handleKeyup: (event: KeyboardEvent) => void;
  handleWindowBlur: () => void;
}

/** 舞台/画布尺寸观察与全局输入监听：随组件挂载绑定、卸载解绑 */
export function useViewportListeners(listeners: ViewportListeners) {
  let resizeObserver: ResizeObserver | null = null;
  let stageElement: HTMLElement | null = null;

  onMounted(() => {
    listeners.measure();
    stageElement = listeners.getStage();
    // 原生 wheel 必须是非 passive，才能 preventDefault 掉浏览器自己的缩放
    stageElement?.addEventListener('wheel', listeners.handleWheel, { passive: false });
    resizeObserver = new ResizeObserver(() => listeners.measure());
    const stage = listeners.getStage();
    const canvas = listeners.getCanvas();
    if (stage) resizeObserver.observe(stage);
    if (canvas) resizeObserver.observe(canvas);
    window.addEventListener('keydown', listeners.handleKeydown);
    window.addEventListener('keyup', listeners.handleKeyup);
    window.addEventListener('blur', listeners.handleWindowBlur);
    // 指针在舞台外抬起时 stage 收不到 up：挂到 window 上兜底，别让按下状态卡住
    window.addEventListener('pointerup', listeners.handlePointerUp);
    window.addEventListener('pointercancel', listeners.handlePointerCancel);
  });

  onBeforeUnmount(() => {
    stageElement?.removeEventListener('wheel', listeners.handleWheel);
    stageElement = null;
    resizeObserver?.disconnect();
    resizeObserver = null;
    window.removeEventListener('keydown', listeners.handleKeydown);
    window.removeEventListener('keyup', listeners.handleKeyup);
    window.removeEventListener('blur', listeners.handleWindowBlur);
    window.removeEventListener('pointerup', listeners.handlePointerUp);
    window.removeEventListener('pointercancel', listeners.handlePointerCancel);
  });
}
