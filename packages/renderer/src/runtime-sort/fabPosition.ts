/**
 * 「页面定制」悬浮球的拖拽位置：纯计算，便于单测。
 *
 * 位置只存**左上角坐标**并按视口夹取：窗口变小后旧坐标可能跑到视口外，
 * 读回来必须夹一次，否则按钮会消失且再也点不到。
 */

export const FAB_STORAGE_KEY = 'free-code:runtime-sort:fab';
export const FAB_MARGIN = 8;
/** 与 `fabClass` 的实际尺寸保持一致：拖动夹取要用它算边界 */
export const FAB_WIDTH = 108;
export const FAB_HEIGHT = 34;

export interface FabPoint {
  x: number;
  y: number;
}

const clamp = (value: number, min: number, max: number) => (max < min ? min : Math.min(Math.max(value, min), max));

/** 把坐标夹进视口（留边距），尺寸按给定的按钮宽高 */
export function clampFabPoint(
  point: FabPoint,
  viewport: { width: number; height: number },
  size = { width: FAB_WIDTH, height: FAB_HEIGHT },
): FabPoint {
  return {
    x: clamp(point.x, FAB_MARGIN, viewport.width - FAB_MARGIN - size.width),
    y: clamp(point.y, FAB_MARGIN, viewport.height - FAB_MARGIN - size.height),
  };
}

/** 读取保存的位置；非法数据返回 null（回落到默认右下角） */
export function readFabPoint(raw: string | null): FabPoint | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const x = Number(parsed?.x);
    const y = Number(parsed?.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    return { x, y };
  } catch {
    return null;
  }
}

/**
 * 面板相对悬浮球的摆放：优先开在球的上方、右边缘对齐；
 * 上方空间不足改到下方，右侧空间不足改左对齐。返回值是面板的 left / top。
 */
export function resolvePanelPosition(
  fab: FabPoint,
  panel: { width: number; height: number },
  viewport: { width: number; height: number },
  size = { width: FAB_WIDTH, height: FAB_HEIGHT },
): { left: number; top: number } {
  const gap = 8;
  const fabRight = fab.x + size.width;
  const spaceAbove = fab.y - FAB_MARGIN;
  const spaceRight = viewport.width - FAB_MARGIN - fab.x;

  const top = spaceAbove >= panel.height + gap ? fab.y - panel.height - gap : fab.y + size.height + gap;
  const left = spaceRight >= panel.width ? fabRight - panel.width : fab.x;

  return {
    left: clamp(left, FAB_MARGIN, viewport.width - FAB_MARGIN - panel.width),
    top: clamp(top, FAB_MARGIN, viewport.height - FAB_MARGIN - panel.height),
  };
}

/** 拖动位移是否已超过阈值：用于区分「点击打开」与「拖动移位」 */
export function exceedsDragThreshold(dx: number, dy: number, threshold = 4): boolean {
  return Math.abs(dx) > threshold || Math.abs(dy) > threshold;
}
