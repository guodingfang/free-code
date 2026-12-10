import { describe, expect, it } from 'vitest';
import { resolveCanvasToolAnchor } from '../../packages/ui/src/CanvasTool/anchor';
import {
  chartOrderSections,
  columnOrderRows,
  hasSortableColumns,
  hasSortableSeries,
  isStructureScriptLocked,
  moveIndex,
  moveIndexInPlace,
  reorderByIndex,
} from '../../packages/ui/src/CanvasTool/sortRows';

/**
 * 浮动条摆放规则（editor 与 renderer 共用）：
 * 默认右对齐在元素上沿外、贴顶翻到下方、条比元素宽时改左对齐。
 */
describe('resolveCanvasToolAnchor · 无 bounds（渲染端整页）', () => {
  const base = { top: 300, left: 100, width: 400, height: 200 };

  it('默认右对齐，贴在元素上沿外 34px', () => {
    const anchor = resolveCanvasToolAnchor(base, { viewportWidth: 1280, barWidth: 150 });
    expect(anchor).toMatchObject({ align: 'right', flipDown: false });
    expect(anchor?.bar.top).toBe(300 - 34);
    expect(anchor?.bar.left).toBe(100 + 400 - 150);
  });

  it('条比元素宽时改左对齐（否则会向左溢出元素左边界）', () => {
    const anchor = resolveCanvasToolAnchor({ ...base, width: 80 }, { viewportWidth: 1280, barWidth: 150 });
    expect(anchor).toMatchObject({ align: 'left' });
    expect(anchor?.bar.left).toBe(100);
  });

  it('未测量宽度（0）时退回 right 偏移，不抖动', () => {
    const anchor = resolveCanvasToolAnchor({ ...base, width: 10 }, { viewportWidth: 1280, barWidth: 0 });
    // right = 视口宽 − 元素右边缘（left 100 + width 10）
    expect(anchor?.bar.right).toBe(1280 - 110);
    expect(anchor?.bar.left).toBeUndefined();
  });

  it('元素贴近视口顶部时翻到下方，给 4px 间隙', () => {
    const anchor = resolveCanvasToolAnchor({ ...base, top: 20 }, { viewportWidth: 1280, barWidth: 150 });
    expect(anchor?.flipDown).toBe(true);
    expect(anchor?.bar.top).toBe(20 + 200 + 4);
  });

  it('阈值边界：top 恰为 30 视为贴顶，31 不翻', () => {
    expect(resolveCanvasToolAnchor({ ...base, top: 30 }, { viewportWidth: 1280 })?.flipDown).toBe(true);
    expect(resolveCanvasToolAnchor({ ...base, top: 31 }, { viewportWidth: 1280 })?.flipDown).toBe(false);
  });

  it('rect 为空返回 null', () => {
    expect(resolveCanvasToolAnchor(null, { viewportWidth: 1280 })).toBeNull();
  });
});

describe('resolveCanvasToolAnchor · 有 bounds（中间画布区）', () => {
  // 画布区：左 230 右 1580（右边是属性面板），上下 100~1000
  const bounds = { top: 100, left: 230, right: 1580, bottom: 1000 };

  it('元素右边缘超出画布区时，条被夹回区内（不盖住右侧面板）', () => {
    // 元素右边缘 1700 已越过 bounds.right
    const anchor = resolveCanvasToolAnchor(
      { top: 300, left: 600, width: 1100, height: 300 },
      { viewportWidth: 1920, barWidth: 240, bounds, panelWidth: 312 },
    );
    expect(anchor!.bar.left).toBe(bounds.right - 8 - 240);
    expect(anchor!.bar.left! + 240).toBeLessThanOrEqual(bounds.right);
  });

  it('元素在画布区左侧时，条不会越过左边界', () => {
    const anchor = resolveCanvasToolAnchor(
      { top: 300, left: 100, width: 60, height: 100 },
      { viewportWidth: 1920, barWidth: 240, bounds, panelWidth: 312 },
    );
    expect(anchor!.bar.left).toBe(bounds.left + 8);
  });

  it('元素上沿滚出画布区顶部时，条钉在区顶部而不是翻到元素下方', () => {
    const anchor = resolveCanvasToolAnchor(
      { top: 20, left: 400, width: 800, height: 2000 },
      { viewportWidth: 1920, barWidth: 240, bounds, panelWidth: 312 },
    );
    expect(anchor!.flipDown).toBe(false);
    expect(anchor!.bar.top).toBe(bounds.top + 8);
  });

  it('元素贴着区顶部且下方有空间时，翻到元素下方', () => {
    const anchor = resolveCanvasToolAnchor(
      { top: 110, left: 400, width: 800, height: 60 },
      { viewportWidth: 1920, barWidth: 240, bounds, panelWidth: 312 },
    );
    expect(anchor!.flipDown).toBe(true);
    expect(anchor!.bar.top).toBe(110 + 60 + 4);
  });

  it('面板靠右时向右展开空间不足则改向左展开', () => {
    const anchor = resolveCanvasToolAnchor(
      { top: 300, left: 600, width: 900, height: 300 },
      { viewportWidth: 1920, barWidth: 240, bounds, panelWidth: 312 },
    );
    // 条被夹到最右，右侧已无空间 → 面板向左展开
    expect(anchor!.panelAlign).toBe('right');
  });

  it('元素在区左侧时面板改为向右展开', () => {
    const anchor = resolveCanvasToolAnchor(
      { top: 300, left: 240, width: 60, height: 100 },
      { viewportWidth: 1920, barWidth: 240, bounds, panelWidth: 312 },
    );
    // 条左对齐在 238，左侧空间不足 312 → 面板向右
    expect(anchor!.panelAlign).toBe('left');
  });

  it('条与面板都不会超出画布区左右边界', () => {
    for (const left of [100, 300, 800, 1400, 1700]) {
      const anchor = resolveCanvasToolAnchor(
        { top: 300, left, width: 120, height: 100 },
        { viewportWidth: 1920, barWidth: 240, bounds, panelWidth: 312 },
      )!;
      const barLeft = anchor.bar.left!;
      expect(barLeft).toBeGreaterThanOrEqual(bounds.left);
      expect(barLeft + 240).toBeLessThanOrEqual(bounds.right);
    }
  });
});

describe('reorderByIndex', () => {
  it('按给定下标重排', () => {
    expect(reorderByIndex(['a', 'b', 'c'], [2, 0, 1])).toEqual(['c', 'a', 'b']);
  });

  it('越界 / 重复下标忽略，未提到的项按原相对顺序补后', () => {
    expect(reorderByIndex(['a', 'b', 'c'], [9, 1, 1])).toEqual(['b', 'a', 'c']);
  });

  it('空 order 原样返回（同一个引用）', () => {
    const list = ['a'];
    expect(reorderByIndex(list, [])).toBe(list);
    expect(reorderByIndex(list, undefined)).toBe(list);
  });
});

describe('chartOrderSections · 静态与访客覆盖共用一套模型', () => {
  const grids = [
    { title: 'A', series: [{ name: 'a1', color: '#f00' }, { name: 'a2' }, { name: 'a3' }] },
    { title: 'B', series: [{ name: 'b1' }, { name: 'b2' }] },
  ];

  it('不传覆盖时保持原序，visible 取静态三态', () => {
    const sections = chartOrderSections(grids);
    expect(sections[0]).toMatchObject({ gridIndex: 0, title: 'A' });
    expect(sections[0].rows.map((row) => row.name)).toEqual(['a1', 'a2', 'a3']);
    expect(sections[0].rows.map((row) => row.visible)).toEqual([true, true, true]);
    expect(sections[0].rows[0].color).toBe('#f00');
  });

  it('静态 visible=false 视为隐藏，并标记 explicitVisible', () => {
    const sections = chartOrderSections([{ series: [{ visible: false }, {}] }]);
    expect(sections[0].rows.map((row) => row.visible)).toEqual([false, true]);
    expect(sections[0].rows.map((row) => row.explicitVisible)).toEqual([true, false]);
  });

  it('传覆盖时按原始下标重排 + 隐藏', () => {
    const sections = chartOrderSections(grids, { order: [[2, 0, 1]], hidden: [[1]] });
    expect(sections[0].rows.map((row) => row.name)).toEqual(['a3', 'a1', 'a2']);
    expect(sections[0].rows.map((row) => row.visible)).toEqual([true, true, false]);
  });

  it('节标题缺失时给序号兜底，中间非法项不丢真实 gridIndex', () => {
    const sections = chartOrderSections([null, { series: [{}, {}] }]);
    expect(sections).toHaveLength(1);
    expect(sections[0].gridIndex).toBe(1);
    expect(sections[0].title).toBe('图表 2');
  });

  it('系列名缺失回落「系列 N」，类型映射成中文', () => {
    const sections = chartOrderSections([{ series: [{}, { type: 'line' }, { type: 'heatmap' }] }]);
    expect(sections[0].rows.map((row) => row.name)).toEqual(['系列 1', '系列 2', '系列 3']);
    expect(sections[0].rows.map((row) => row.typeLabel)).toEqual(['柱状', '折线', 'heatmap']);
  });

  it('非法输入不抛错', () => {
    expect(chartOrderSections(undefined)).toEqual([]);
    expect(chartOrderSections('oops')).toEqual([]);
  });
});

describe('columnOrderRows', () => {
  const columns = [{ field: 'c1', title: '列1', fixed: 'left' }, { field: 'c2' }, { type: 'seq' }];

  it('title 优先，缺失回落字段名，功能列回落类型名', () => {
    expect(columnOrderRows(columns).map((row) => row.name)).toEqual(['列1', 'c2', '序号']);
  });

  it('保留 fixed 与真实下标', () => {
    const rows = columnOrderRows(columns);
    expect(rows[0]).toMatchObject({ index: 0, fixed: 'left' });
    expect(rows[2]).toMatchObject({ index: 2, typeLabel: '序号' });
  });

  it('覆盖：按原始下标重排 + 隐藏', () => {
    const rows = columnOrderRows(columns, { order: [2, 0, 1], hidden: [1] });
    expect(rows.map((row) => row.name)).toEqual(['序号', '列1', 'c2']);
    expect(rows.map((row) => row.visible)).toEqual([true, true, false]);
    expect(rows.map((row) => row.index)).toEqual([2, 0, 1]);
  });

  it('fixed 覆盖优先于列自带值（渲染端固定只落本机，列自身没有这个值）', () => {
    const rows = columnOrderRows(columns, { fixed: { '1': 'left' } });
    expect(rows.map((row) => row.fixed)).toEqual(['left', 'left', '']);
  });

  it('fixed 覆盖为空串 = 显式取消固定，不能回落列自带值', () => {
    // 列 0 自带 fixed: 'left'，访客点了取消 → 必须显示「未固定」，否则图标无法取消
    const rows = columnOrderRows(columns, { fixed: { '0': '' } });
    expect(rows[0].fixed).toBe('');
  });

  it('fixed 覆盖与 reorder 同时存在时仍按原始下标对应', () => {
    const rows = columnOrderRows(columns, { order: [2, 0, 1], fixed: { '2': 'right' } });
    expect(rows.map((row) => row.index)).toEqual([2, 0, 1]);
    expect(rows.map((row) => row.fixed)).toEqual(['right', 'left', '']);
  });

  it('中间非法项不导致下标左移', () => {
    const rows = columnOrderRows([null, { field: 'b', title: 'B' }]);
    expect(rows).toHaveLength(1);
    expect(rows[0].index).toBe(1);
  });
});

describe('入口条件与脚本锁', () => {
  it('图表：任一节 ≥2 系列才可排序', () => {
    expect(hasSortableSeries([{ series: [{}, {}] }])).toBe(true);
    expect(hasSortableSeries([{ series: [{}] }])).toBe(false);
    expect(hasSortableSeries(undefined)).toBe(false);
  });

  it('表格：≥2 列才可排序', () => {
    expect(hasSortableColumns([{}, {}])).toBe(true);
    expect(hasSortableColumns([{}])).toBe(false);
  });

  it('结构脚本有内容且未禁用 → 锁定', () => {
    expect(isStructureScriptLocked({ gridsScript: 'return []' }, 'gridsScript', 'gridsScriptEnabled')).toBe(true);
    expect(
      isStructureScriptLocked(
        { gridsScript: 'return []', gridsScriptEnabled: false },
        'gridsScript',
        'gridsScriptEnabled',
      ),
    ).toBe(false);
    expect(isStructureScriptLocked({ gridsScript: '  ' }, 'gridsScript', 'gridsScriptEnabled')).toBe(false);
    expect(isStructureScriptLocked(null, 'gridsScript', 'gridsScriptEnabled')).toBe(false);
  });
});

describe('moveIndex / moveIndexInPlace', () => {
  it('moveIndex 返回新数组（访客覆盖不能就地改）', () => {
    const source = [0, 1, 2];
    expect(moveIndex(source, 2, 0)).toEqual([2, 0, 1]);
    expect(source).toEqual([0, 1, 2]);
  });

  it('moveIndexInPlace 就地改，越界 / 同位置返回 false', () => {
    const list = [0, 1, 2];
    expect(moveIndexInPlace(list, 0, 0)).toBe(false);
    expect(moveIndexInPlace(list, -1, 0)).toBe(false);
    expect(moveIndexInPlace(list, 0, 9)).toBe(false);
    expect(list).toEqual([0, 1, 2]);
    expect(moveIndexInPlace(list, 0, 2)).toBe(true);
    expect(list).toEqual([1, 2, 0]);
  });

  it('非整数下标拒绝（拖拽 hover 可能算出小数）', () => {
    expect(moveIndexInPlace([0, 1], 0.5, 1)).toBe(false);
  });
});
