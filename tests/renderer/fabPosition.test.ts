import { describe, expect, it } from 'vitest';
import {
  FAB_HEIGHT,
  FAB_MARGIN,
  FAB_WIDTH,
  clampFabPoint,
  exceedsDragThreshold,
  readFabPoint,
  resolvePanelPosition,
} from '../../packages/renderer/src/runtime-sort/fabPosition';

const viewport = { width: 1200, height: 800 };
const size = { width: FAB_WIDTH, height: FAB_HEIGHT };

describe('clampFabPoint · 悬浮球位置夹取', () => {
  it('视口内的坐标原样保留', () => {
    expect(clampFabPoint({ x: 400, y: 300 }, viewport, size)).toEqual({ x: 400, y: 300 });
  });

  it('窗口变小后旧坐标越界：夹回视口内，不会消失', () => {
    const point = clampFabPoint({ x: 1900, y: 1000 }, viewport, size);
    expect(point.x).toBe(viewport.width - FAB_MARGIN - size.width);
    expect(point.y).toBe(viewport.height - FAB_MARGIN - size.height);
  });

  it('负坐标夹到边距', () => {
    expect(clampFabPoint({ x: -50, y: -50 }, viewport, size)).toEqual({ x: FAB_MARGIN, y: FAB_MARGIN });
  });

  it('视口比按钮还窄时仍返回可用坐标，不抛错', () => {
    const point = clampFabPoint({ x: 500, y: 500 }, { width: 40, height: 20 }, size);
    expect(Number.isFinite(point.x)).toBe(true);
    expect(Number.isFinite(point.y)).toBe(true);
  });
});

describe('readFabPoint · 读取本地位置', () => {
  it('合法 JSON 读回坐标', () => {
    expect(readFabPoint('{"x":12,"y":34}')).toEqual({ x: 12, y: 34 });
  });

  it('空值 / 非法 JSON / 缺字段 / 非数字 都返回 null（回落默认位置）', () => {
    expect(readFabPoint(null)).toBeNull();
    expect(readFabPoint('')).toBeNull();
    expect(readFabPoint('not-json')).toBeNull();
    expect(readFabPoint('{"x":1}')).toBeNull();
    expect(readFabPoint('{"x":"a","y":2}')).toBeNull();
  });
});

describe('resolvePanelPosition · 面板相对悬浮球摆放', () => {
  const panel = { width: 380, height: 300 };

  it('球在下方：面板开在球上方', () => {
    const pos = resolvePanelPosition({ x: 700, y: 700 }, panel, viewport, size);
    expect(pos.top).toBe(700 - panel.height - 8);
  });

  it('球在上方空间不足：面板翻到球下方', () => {
    const pos = resolvePanelPosition({ x: 700, y: 20 }, panel, viewport, size);
    expect(pos.top).toBe(20 + size.height + 8);
  });

  it('空间充足时面板右边缘与球右边缘对齐', () => {
    const pos = resolvePanelPosition({ x: 700, y: 700 }, panel, viewport, size);
    expect(pos.left + panel.width).toBe(700 + size.width);
  });

  it('球贴右边缘：面板夹回视口内（宁可不对齐也不能超出）', () => {
    const pos = resolvePanelPosition({ x: 1100, y: 700 }, panel, viewport, size);
    expect(pos.left).toBe(viewport.width - FAB_MARGIN - panel.width);
  });

  it('球贴左边缘：面板夹到左侧边距，不会溢出', () => {
    const pos = resolvePanelPosition({ x: 10, y: 700 }, panel, viewport, size);
    expect(pos.left).toBe(FAB_MARGIN);
  });

  it('任何位置下面板都完整落在视口内', () => {
    for (const x of [0, 100, 600, 1150, 1190]) {
      for (const y of [0, 50, 400, 780]) {
        const pos = resolvePanelPosition({ x, y }, panel, viewport, size);
        expect(pos.left).toBeGreaterThanOrEqual(FAB_MARGIN);
        expect(pos.top).toBeGreaterThanOrEqual(FAB_MARGIN);
        expect(pos.left + panel.width).toBeLessThanOrEqual(viewport.width - FAB_MARGIN);
        expect(pos.top + panel.height).toBeLessThanOrEqual(viewport.height - FAB_MARGIN);
      }
    }
  });
});

describe('exceedsDragThreshold · 区分点击与拖动', () => {
  it('微小位移视为点击', () => {
    expect(exceedsDragThreshold(1, 2)).toBe(false);
    expect(exceedsDragThreshold(0, 0)).toBe(false);
  });

  it('超过阈值视为拖动', () => {
    expect(exceedsDragThreshold(10, 0)).toBe(true);
    expect(exceedsDragThreshold(0, -10)).toBe(true);
  });
});
