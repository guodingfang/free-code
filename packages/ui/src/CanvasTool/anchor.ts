/**
 * 画布浮动条（tool）的定位几何。
 *
 * 抽成纯函数：editor 与 renderer 共用同一套摆放规则，避免两边各写一份后漂移。
 * 规则（沿自编辑器，并加上「不许跑出画布区域」的约束）：
 * 1. 优先放在元素上方，右对齐到元素右边缘；
 * 2. 上方放不下时翻到元素下方；元素比可视区还高时钉在可视区顶部；
 * 3. 浮动条比元素宽时改左对齐，否则会向左溢出元素左边界；
 * 4. 给了 `bounds`（中间画布区）时，条与面板都必须落在其中 —— 否则会盖到左右面板。
 */

export interface AnchorRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

/** 可用区域（视口坐标）：中间画布区，不含左右面板 */
export interface AnchorBounds {
  top: number;
  left: number;
  right: number;
  bottom: number;
}

export interface AnchorOptions {
  /** 视口宽度（用于把「元素右边缘」换算成 right 偏移） */
  viewportWidth: number;
  /** 浮动条实测宽度；0 / 未测量时按右对齐处理 */
  barWidth?: number;
  /** 浮动条高度 */
  barHeight?: number;
  /** 元素顶部小于等于该值时翻到下方（无 bounds 时使用） */
  flipThreshold?: number;
  /** 浮动条高度 + 间隙 */
  offset?: number;
  /** 距可用区域边缘的最小留白 */
  edgeInset?: number;
  /** 可用区域；不传则不约束（渲染端整页就是可用区） */
  bounds?: AnchorBounds | null;
  /** 排序面板宽度，用于判断面板该往哪边展开 */
  panelWidth?: number;
}

export interface CanvasToolAnchor {
  /** 浮动条与面板的水平对齐方向 */
  align: 'left' | 'right';
  /** 浮动条是否翻到了元素下方（面板随之向上展开） */
  flipDown: boolean;
  /** 浮动条的内联位置（按左边界给，便于夹取） */
  bar: { top: number; left?: number; right?: number };
  /** 面板相对浮动条的对齐方向 */
  panelAlign: 'left' | 'right';
}

export const TOOL_FLIP_THRESHOLD = 30;
export const TOOL_OFFSET = 34;
export const TOOL_EDGE_INSET = 8;
export const TOOL_BAR_HEIGHT = 30;

const clamp = (value: number, min: number, max: number) => (max < min ? min : Math.min(Math.max(value, min), max));

export function resolveCanvasToolAnchor(
  rect: AnchorRect | null | undefined,
  options: AnchorOptions,
): CanvasToolAnchor | null {
  if (!rect) return null;
  const {
    viewportWidth,
    barWidth = 0,
    barHeight = TOOL_BAR_HEIGHT,
    flipThreshold = TOOL_FLIP_THRESHOLD,
    offset = TOOL_OFFSET,
    edgeInset = TOOL_EDGE_INSET,
    bounds = null,
    panelWidth = barWidth,
  } = options;

  const align: 'left' | 'right' = barWidth > 0 && barWidth > rect.width ? 'left' : 'right';
  const elementRight = rect.left + rect.width;

  /* ── 垂直：优先上方，其次下方，都放不下就钉在可用区顶部 ── */
  const minTop = (bounds ? bounds.top : 0) + edgeInset;
  const maxTop = bounds ? bounds.bottom - edgeInset - barHeight : Number.POSITIVE_INFINITY;
  const aboveTop = rect.top - offset;
  const belowTop = rect.top + rect.height + 4;

  let flipDown: boolean;
  let top: number;
  if (bounds) {
    if (aboveTop >= minTop) {
      flipDown = false;
      top = aboveTop;
    } else if (belowTop + barHeight <= bounds.bottom - edgeInset) {
      // 元素贴着可用区顶部：翻到元素下方
      flipDown = true;
      top = belowTop;
    } else {
      // 元素比可用区还高：钉在顶部，面板向下展开（此时没有「上方」可用）
      flipDown = false;
      top = minTop;
    }
    top = clamp(top, minTop, maxTop);
  } else {
    flipDown = rect.top <= flipThreshold;
    top = Math.max(flipDown ? belowTop : aboveTop, 4);
  }

  /* ── 水平：条必须落在可用区里 ── */
  let left: number | undefined;
  let right: number | undefined;
  if (barWidth > 0) {
    const desiredLeft = align === 'left' ? rect.left : elementRight - barWidth;
    left = bounds ? clamp(desiredLeft, bounds.left + edgeInset, bounds.right - edgeInset - barWidth) : desiredLeft;
  } else if (bounds) {
    // 还没测到宽度：只能夹右侧偏移，宽度测量完成后会立刻重算
    right = clamp(viewportWidth - elementRight, Math.max(bounds.left, edgeInset), Number.POSITIVE_INFINITY);
  } else {
    right = Math.max(viewportWidth - elementRight, edgeInset);
  }

  /* ── 面板：宽于浮动条，要选有空间的一侧展开 ── */
  const barLeft = left ?? (right !== undefined ? viewportWidth - right - barWidth : rect.left);
  const barRight = barLeft + barWidth;
  let panelAlign: 'left' | 'right' = align;
  if (bounds && barWidth > 0) {
    const roomToLeft = barRight - (bounds.left + edgeInset);
    const roomToRight = bounds.right - edgeInset - barLeft;
    if (roomToLeft >= panelWidth) panelAlign = 'right';
    else if (roomToRight >= panelWidth) panelAlign = 'left';
    else panelAlign = roomToLeft >= roomToRight ? 'right' : 'left';
  }

  return {
    align,
    flipDown,
    panelAlign,
    bar: { top, ...(left === undefined ? {} : { left }), ...(right === undefined ? {} : { right }) },
  };
}

/**
 * 元素是否与可用区域有交集。
 *
 * 画布平移后选中元素可能整个移出可视区：此时浮动条会被夹在区边缘悬空显示，
 * 指向一个看不见的元素 —— 这种情况应当直接隐藏，而不是钉在边上。
 */
export function intersectsBounds(
  rect: AnchorRect | null | undefined,
  bounds: AnchorBounds | null | undefined,
): boolean {
  if (!rect) return false;
  if (!bounds) return true;
  return !(
    rect.left + rect.width <= bounds.left ||
    rect.left >= bounds.right ||
    rect.top + rect.height <= bounds.top ||
    rect.top >= bounds.bottom
  );
}
