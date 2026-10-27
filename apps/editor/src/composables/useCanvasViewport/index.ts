import { computed, ref, watch } from 'vue';
import {
  CANVAS_EDGE_GAP,
  CANVAS_ZOOM_STEP,
  MAX_CANVAS_ZOOM,
  MIN_CANVAS_ZOOM,
  WHEEL_ZOOM_SENSITIVITY,
} from './constants';
import { clamp, clampAxis, normalizeWheelDelta, roundZoom } from './geometry';
import type { AnchorPoint } from './geometry';
import { useViewportListeners } from './observers';
import { usePanGesture } from './pointer';

export { MAX_CANVAS_ZOOM, MIN_CANVAS_ZOOM } from './constants';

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

  const zoomPercent = computed(() => Math.round(zoom.value * 100));
  const canZoomIn = computed(() => zoom.value < MAX_CANVAS_ZOOM - 0.001);
  const canZoomOut = computed(() => zoom.value > MIN_CANVAS_ZOOM + 0.001);

  let hasCentered = false;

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
   */
  const handleWheel = (event: WheelEvent) => {
    const stage = stageRef.value;
    if (!stage) return;
    // 只有 passive:false 的原生监听才能阻止浏览器缩放/整页滚动（见 useViewportListeners）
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

  const gesture = usePanGesture({
    getStage: () => stageRef.value,
    readPan: () => ({ x: panX.value, y: panY.value }),
    writePan: (nextPanX, nextPanY) => {
      panX.value = nextPanX;
      panY.value = nextPanY;
    },
    clampPan,
  });

  useViewportListeners({
    getStage: () => stageRef.value,
    getCanvas: () => canvasRef.value,
    measure,
    handleWheel,
    handlePointerUp: gesture.handlePointerUp,
    handlePointerCancel: gesture.handlePointerCancel,
    handleKeydown: gesture.handleKeydown,
    handleKeyup: gesture.handleKeyup,
    handleWindowBlur: gesture.handleWindowBlur,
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
    isPanning: gesture.isPanning,
    isSpaceHeld: gesture.isSpaceHeld,
    isPointerPressed: gesture.isPointerPressed,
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
    handlePointerDown: gesture.handlePointerDown,
    handlePointerMove: gesture.handlePointerMove,
    handlePointerUp: gesture.handlePointerUp,
    handlePointerCancel: gesture.handlePointerCancel,
    consumeSuppressedClick: gesture.consumeSuppressedClick,
  };
}
