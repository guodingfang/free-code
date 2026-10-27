import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';

/** 缩放上下限：低于 25% 组件无法辨认，高于 200% 画布只剩像素 */
export const MIN_CANVAS_ZOOM = 0.25;
export const MAX_CANVAS_ZOOM = 2;

/** 按钮 / 快捷键每次缩放的步长 */
const CANVAS_ZOOM_STEP = 0.1;
/** 滚轮缩放灵敏度：deltaY 每 100 约等于 ×1.16，接近设计工具的手感 */
const WHEEL_ZOOM_SENSITIVITY = 0.0015;
/** 平移后画布至少要留在视口里的像素，避免拖丢之后找不回来 */
const CANVAS_KEEP_VISIBLE = 96;
/** 画布比视口小时四周留出的空隙；比视口大时顶边留出的空隙 */
const CANVAS_EDGE_GAP = 24;
/** 按下后位移超过它才算拖动：低于阈值的仍是点击，不能抢走选中 */
const PAN_DRAG_THRESHOLD = 3;

/**
 * 命中这些节点的指针手势归组件自己（按钮、表单控件、可编辑区、
 * 以及显式声明 data-no-canvas-pan 的浮层），不用来平移画布。
 */
const INTERACTIVE_SELECTOR =
  'button, a, input, textarea, select, [contenteditable="true"], [role="button"], [data-no-canvas-pan]';

type AnchorPoint = { x: number; y: number };

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/** 缩放值统一保留两位小数，避免出现 0.30000000000000004 这类浮点尾巴 */
const roundZoom = (value: number) => Math.round(value * 100) / 100;

const asElement = (target: EventTarget | null): Element | null => (target instanceof Element ? target : null);

const matchesInteractive = (target: EventTarget | null) => !!asElement(target)?.closest(INTERACTIVE_SELECTOR);

/**
 * 画布视口：把画布包进一个定尺寸、overflow-hidden 的舞台，只改 transform 实现缩放/平移。
 *
 * 为什么不用改动布局的方式：`#editor` 仍是普通文档流里的一层，
 * 组件测量（getBoundingClientRect 走 offsetTop/offsetLeft）、拖放落点、
 * 选中框定位都还按布局坐标工作；缩放只影响视觉，不改这些数字。
 * 需要把客户端坐标换算成画布坐标的地方，记得除以 `zoom`。
 */
export function useCanvasViewport(getPageWidth: () => number) {
  /** 舞台：定尺寸、overflow-hidden 的外层容器 */
  const stageRef = ref<HTMLElement | null>(null);
  /** 画布本体：#editor，组件测量与拖放都认这个 id */
  const canvasRef = ref<HTMLElement | null>(null);

  const zoom = ref(1);
  const panX = ref(0);
  const panY = ref(0);
  const stageWidth = ref(0);
  const stageHeight = ref(0);
  const canvasHeight = ref(0);
  const isPanning = ref(false);
  /** 空格按住 = 临时抓手模式，左键也可以拖动画布 */
  const isSpaceHeld = ref(false);
  /** 指针已按下（含尚未越过拖动阈值的那一段），用于临时禁止框选 */
  const isPointerPressed = ref(false);

  const zoomPercent = computed(() => Math.round(zoom.value * 100));
  const canZoomIn = computed(() => zoom.value < MAX_CANVAS_ZOOM - 0.001);
  const canZoomOut = computed(() => zoom.value > MIN_CANVAS_ZOOM + 0.001);

  let hasCentered = false;
  let activePointerId: number | null = null;
  /** 左键在空白处按下、还没越过拖动阈值：越界前不动画布，点击照常生效 */
  let pendingPointer: AnchorPoint | null = null;
  let pressOrigin: AnchorPoint = { x: 0, y: 0 };
  let panOrigin: AnchorPoint = { x: 0, y: 0 };
  /** 拖动结束后浏览器还会补一个 click，用这个标记让画布点击逻辑跳过它 */
  let suppressNextClick = false;

  const clampAxis = (value: number, contentSize: number, stageSize: number) => {
    if (stageSize <= 0) return value;
    const visible = Math.min(CANVAS_KEEP_VISIBLE, contentSize);
    return clamp(value, visible - contentSize, stageSize - visible);
  };

  const clampPan = () => {
    panX.value = clampAxis(panX.value, getPageWidth() * zoom.value, stageWidth.value);
    panY.value = clampAxis(panY.value, canvasHeight.value * zoom.value, stageHeight.value);
  };

  /** 复位到「水平居中；比视口矮就垂直居中，比视口高就贴顶留白」 */
  const centerCanvas = () => {
    const width = getPageWidth() * zoom.value;
    const height = canvasHeight.value * zoom.value;
    panX.value = (stageWidth.value - width) / 2;
    panY.value = height <= stageHeight.value - CANVAS_EDGE_GAP * 2 ? (stageHeight.value - height) / 2 : CANVAS_EDGE_GAP;
    clampPan();
  };

  const measure = () => {
    const stage = stageRef.value;
    const canvas = canvasRef.value;
    if (stage) {
      const width = stage.clientWidth;
      const height = stage.clientHeight;
      if (width > 0 && height > 0) {
        stageWidth.value = width;
        stageHeight.value = height;
      }
    }
    if (canvas) canvasHeight.value = canvas.offsetHeight;

    // 首次量到完整尺寸（舞台和画布都有高度）才居中；之后只做边界收敛
    if (!hasCentered && stageWidth.value > 0 && stageHeight.value > 0 && canvasHeight.value > 0) {
      hasCentered = true;
      centerCanvas();
      return;
    }
    clampPan();
  };

  /** 以锚点为中心缩放：锚点下的画布内容保持不动，滚轮缩放才「跟手」 */
  const setZoom = (value: number, anchor?: AnchorPoint) => {
    const nextZoom = roundZoom(clamp(value, MIN_CANVAS_ZOOM, MAX_CANVAS_ZOOM));
    if (nextZoom === zoom.value) return;
    const point = anchor ?? { x: stageWidth.value / 2, y: stageHeight.value / 2 };
    const contentX = (point.x - panX.value) / zoom.value;
    const contentY = (point.y - panY.value) / zoom.value;
    zoom.value = nextZoom;
    panX.value = point.x - contentX * nextZoom;
    panY.value = point.y - contentY * nextZoom;
    clampPan();
  };

  const zoomByFactor = (factor: number, anchor?: AnchorPoint) => setZoom(zoom.value * factor, anchor);
  const zoomIn = () => setZoom(zoom.value + CANVAS_ZOOM_STEP);
  const zoomOut = () => setZoom(zoom.value - CANVAS_ZOOM_STEP);

  const resetZoom = () => {
    zoom.value = 1;
    centerCanvas();
  };

  /** 适应宽度：宽度铺满舞台（两端留 CANVAS_EDGE_GAP），高度过高时贴顶 */
  const fitWidth = () => {
    const available = stageWidth.value - CANVAS_EDGE_GAP * 2;
    if (available <= 0 || getPageWidth() <= 0) return;
    zoom.value = roundZoom(clamp(available / getPageWidth(), MIN_CANVAS_ZOOM, MAX_CANVAS_ZOOM));
    centerCanvas();
  };

  const panBy = (deltaX: number, deltaY: number) => {
    panX.value += deltaX;
    panY.value += deltaY;
    clampPan();
  };

  /**
   * 滚轮：Ctrl/⌘ + 滚轮缩放（含触控板双指捏合），普通滚轮平移。
   * Firefox 的 deltaMode 是行数而不是像素，按 16px/行换算。
   */
  const normalizeWheelDelta = (event: WheelEvent, value: number) => (event.deltaMode === 1 ? value * 16 : value);

  const handleWheel = (event: WheelEvent) => {
    const stage = stageRef.value;
    if (!stage) return;
    // 只有 passive:false 的原生监听才能阻止浏览器缩放/整页滚动（见 onMounted）
    event.preventDefault();
    if (event.ctrlKey || event.metaKey) {
      const rect = stage.getBoundingClientRect();
      zoomByFactor(Math.exp(-normalizeWheelDelta(event, event.deltaY) * WHEEL_ZOOM_SENSITIVITY), {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
      });
      return;
    }
    panBy(-normalizeWheelDelta(event, event.deltaX), -normalizeWheelDelta(event, event.deltaY));
  };

  const startPan = (event: PointerEvent) => {
    activePointerId = event.pointerId;
    pressOrigin = { x: event.clientX, y: event.clientY };
    panOrigin = { x: panX.value, y: panY.value };
    pendingPointer = null;
    isPanning.value = true;
    isPointerPressed.value = true;
    // 捕获指针：拖出舞台后仍能继续平移，松手也收得到
    stageRef.value?.setPointerCapture(event.pointerId);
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
      panX.value = panOrigin.x + (event.clientX - pressOrigin.x);
      panY.value = panOrigin.y + (event.clientY - pressOrigin.y);
      clampPan();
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
      const stage = stageRef.value;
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

  let resizeObserver: ResizeObserver | null = null;
  let stageElement: HTMLElement | null = null;

  onMounted(() => {
    measure();
    stageElement = stageRef.value;
    // 原生 wheel 必须是非 passive，才能 preventDefault 掉浏览器自己的缩放
    stageElement?.addEventListener('wheel', handleWheel, { passive: false });
    resizeObserver = new ResizeObserver(() => measure());
    if (stageRef.value) resizeObserver.observe(stageRef.value);
    if (canvasRef.value) resizeObserver.observe(canvasRef.value);
    window.addEventListener('keydown', handleKeydown);
    window.addEventListener('keyup', handleKeyup);
    window.addEventListener('blur', handleWindowBlur);
    // 指针在舞台外抬起时 stage 收不到 up：挂到 window 上兜底，别让按下状态卡住
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerCancel);
  });

  onBeforeUnmount(() => {
    stageElement?.removeEventListener('wheel', handleWheel);
    stageElement = null;
    resizeObserver?.disconnect();
    resizeObserver = null;
    window.removeEventListener('keydown', handleKeydown);
    window.removeEventListener('keyup', handleKeyup);
    window.removeEventListener('blur', handleWindowBlur);
    window.removeEventListener('pointerup', handlePointerUp);
    window.removeEventListener('pointercancel', handlePointerCancel);
  });

  // 改画布宽度相当于换了一张纸：水平重新居中，纵向交给 clampPan 收敛
  watch(
    getPageWidth,
    () => {
      if (!hasCentered) return;
      measure();
      panX.value = (stageWidth.value - getPageWidth() * zoom.value) / 2;
      clampPan();
    },
    { flush: 'post' },
  );

  return {
    stageRef,
    canvasRef,
    zoom,
    zoomPercent,
    panX,
    panY,
    isPanning,
    isSpaceHeld,
    isPointerPressed,
    canZoomIn,
    canZoomOut,
    setZoom,
    zoomByFactor,
    zoomIn,
    zoomOut,
    resetZoom,
    fitWidth,
    panBy,
    handleWheel,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handlePointerCancel,
    consumeSuppressedClick,
  };
}
