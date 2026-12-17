import { describe, expect, it } from 'vitest';
import {
  applyChartOverride,
  applyTableOverride,
  setTableFixed,
  chartSections,
  readPropOverrides,
  setChartHidden,
  setChartOrder,
  setTableHidden,
  setTableOrder,
  tableOrderRows,
  moveByOriginalIndex,
} from '../../packages/renderer/src/runtime-sort/propOverrides';

const chartProps = {
  grids: [
    { title: 'A', series: [{ name: 'a1' }, { name: 'a2' }, { name: 'a3' }] },
    { title: 'B', series: [{ name: 'b1' }, { name: 'b2' }] },
  ],
};

const tableProps = {
  columns: [
    { field: 'c1', title: '列1' },
    { field: 'c2', title: '列2' },
    { field: 'c3', title: '列3' },
  ],
};

const names = (props: Record<string, any>) => props.grids.map((grid: any) => grid.series.map((s: any) => s.name));

describe('图表系列覆盖 · 排序与隐藏都以原始下标为基准', () => {
  it('没有覆盖时原样返回', () => {
    expect(applyChartOverride(chartProps)).toBe(chartProps);
  });

  it('按原始下标重排某一节，另一节不受影响', () => {
    const next = applyChartOverride(chartProps, { gridOrder: [[2, 0, 1]], hidden: [] });
    expect(names(next)).toEqual([
      ['a3', 'a1', 'a2'],
      ['b1', 'b2'],
    ]);
    // 不能改到原对象
    expect(names(chartProps)[0]).toEqual(['a1', 'a2', 'a3']);
  });

  it('隐藏按原始下标判定，即使顺序已被打乱', () => {
    const next = applyChartOverride(chartProps, { gridOrder: [[2, 0, 1]], hidden: [[1]] });
    // a2 是原始下标 1：先被滤掉，再按 [2,0,1] 重排剩余
    expect(names(next)[0]).toEqual(['a3', 'a1']);
  });

  it('越界 / 重复下标被忽略，剩余项按原相对顺序补在后面', () => {
    const next = applyChartOverride(chartProps, { gridOrder: [[9, 0, 0]], hidden: [] });
    expect(names(next)[0]).toEqual(['a1', 'a2', 'a3']);
  });

  it('结构非法不抛错', () => {
    expect(applyChartOverride({}, { gridOrder: [[]], hidden: [[]] })).toEqual({});
    expect(applyChartOverride({ grids: [null, 3] }, { gridOrder: [[]], hidden: [[]] })).toEqual({
      grids: [null, 3],
    });
  });
});

describe('表格列覆盖', () => {
  it('按原始下标重排', () => {
    const next = applyTableOverride(tableProps, { order: [2, 1, 0], hidden: [] });
    expect(next.columns.map((c: any) => c.field)).toEqual(['c3', 'c2', 'c1']);
  });

  it('隐藏按原始下标，且不因重排失效', () => {
    const next = applyTableOverride(tableProps, { order: [2, 0, 1], hidden: [1] });
    expect(next.columns.map((c: any) => c.field)).toEqual(['c3', 'c1']);
  });

  it('没有 order 时保持原顺序只做过滤', () => {
    const next = applyTableOverride(tableProps, { order: [], hidden: [0] });
    expect(next.columns.map((c: any) => c.field)).toEqual(['c2', 'c3']);
  });
});

describe('展示模型', () => {
  it('图表按节分组：面板列出重排后的全部系列（含已隐藏），隐藏项标 visible=false', () => {
    const sections = chartSections(chartProps, { gridOrder: [[1, 0, 2]], hidden: [[1]] });
    expect(sections[0].title).toBe('A');
    // 顺序是 [1,0,2] 的搬运结果；隐藏项照样列出，否则没法在面板里恢复
    expect(sections[0].rows.map((row) => row.name)).toEqual(['a2', 'a1', 'a3']);
    expect(sections[0].rows.map((row) => row.visible)).toEqual([false, true, true]);
    expect(sections[0].rows.map((row) => row.index)).toEqual([1, 0, 2]);
  });

  it('表格列行带上 visible 与真实下标', () => {
    const rows = tableOrderRows(tableProps, { order: [2, 0, 1], hidden: [2] });
    expect(rows.map((row) => row.name)).toEqual(['列3', '列1', '列2']);
    expect(rows.map((row) => row.visible)).toEqual([false, true, true]);
    expect(rows.map((row) => row.index)).toEqual([2, 0, 1]);
  });

  it('名称为空时回落序号 / 字段', () => {
    const sections = chartSections({ grids: [{ series: [{}, { field: 'x' }] }] });
    expect(sections[0].rows.map((row) => row.name)).toEqual(['系列 1', '系列 2']);
  });
});

describe('setter 返回新对象（watch 才能识别变化）', () => {
  it('setChartOrder 不改原对象，且能补齐缺失的节', () => {
    const base = { gridOrder: [[0]], hidden: [[1]] };
    const next = setChartOrder(base, 2, [1, 0]);
    expect(next).not.toBe(base);
    expect(next.gridOrder[2]).toEqual([1, 0]);
    expect(base.gridOrder.length).toBe(1);
  });

  it('setChartHidden 保留既有顺序', () => {
    const next = setChartHidden({ gridOrder: [[2, 1, 0]], hidden: [] }, 0, [2]);
    expect(next.gridOrder[0]).toEqual([2, 1, 0]);
    expect(next.hidden[0]).toEqual([2]);
  });

  it('setChartOrder / setChartHidden 不丢掉图表之间的顺序', () => {
    const base = { gridOrder: [[0]], hidden: [], chartGroupOrder: [1, 0] };
    expect(setChartOrder(base, 0, [1, 0]).chartGroupOrder).toEqual([1, 0]);
    expect(setChartHidden(base, 0, [1]).chartGroupOrder).toEqual([1, 0]);
  });

  it('setTableOrder / setTableHidden 互不覆盖', () => {
    const withOrder = setTableOrder(undefined, [1, 0]);
    const withHidden = setTableHidden(withOrder, [1]);
    expect(withHidden.order).toEqual([1, 0]);
    expect(withHidden.hidden).toEqual([1]);
  });
});

describe('面板拖动 · 原始下标换成展示位置', () => {
  it('重排后再拖动按展示位置挪动，而不是拿原始下标当位置', () => {
    // 展示顺序 [0,4,1,2,3]：把原始下标 1 拖到 4 的位置 → [0,1,4,2,3]
    expect(moveByOriginalIndex([0, 4, 1, 2, 3], 1, 4)).toEqual([0, 1, 4, 2, 3]);
    expect(moveByOriginalIndex([0, 4, 1, 2, 3], 4, 2)).toEqual([0, 1, 2, 4, 3]);
  });

  it('下标不存在或起止相同不改动（返回原数组，调用方据此跳过写入）', () => {
    const order = [0, 1, 2];
    expect(moveByOriginalIndex(order, 9, 1)).toBe(order);
    expect(moveByOriginalIndex(order, 0, 9)).toBe(order);
    expect(moveByOriginalIndex(order, 1, 1)).toBe(order);
  });
});

describe('readPropOverrides · 快照校验', () => {
  it('结构合法时读回', () => {
    const parsed = readPropOverrides({
      chart: { e1: { gridOrder: [[1, 0]], hidden: [[0]] } },
      table: { e2: { order: [1, 0], hidden: [] } },
    });
    expect(parsed.chart.e1.gridOrder).toEqual([[1, 0]]);
    expect(parsed.table.e2.order).toEqual([1, 0]);
  });

  it('结构不合法整条丢弃，宁可用原始顺序', () => {
    const parsed = readPropOverrides({
      chart: { bad: { gridOrder: 'x', hidden: [] }, worse: { gridOrder: [[0]], hidden: [[-1]] } },
      table: { bad: { order: [0], hidden: 'x' } },
    });
    expect(parsed.chart).toEqual({});
    expect(parsed.table).toEqual({});
  });

  it('非法输入返回空覆盖', () => {
    expect(readPropOverrides(null)).toEqual({ chart: {}, table: {} });
    expect(readPropOverrides('oops')).toEqual({ chart: {}, table: {} });
    expect(readPropOverrides([1, 2])).toEqual({ chart: {}, table: {} });
  });
});

describe('表格列固定覆盖（访客本机）', () => {
  const columns = [
    { field: 'c1', title: '列1' },
    { field: 'c2', title: '列2' },
    { field: 'c3', title: '列3' },
  ];

  it('把固定写进对应列', () => {
    const next = applyTableOverride({ columns }, { order: [], hidden: [], fixed: { '0': 'left', '2': 'right' } });
    expect(next.columns[0].fixed).toBe('left');
    expect(next.columns[2].fixed).toBe('right');
    expect(next.columns[1].fixed).toBeUndefined();
  });

  it("fixed 为 '' 表示显式取消固定：删字段而不是留空值", () => {
    const withFixed = { columns: [{ ...columns[0], fixed: 'left' }, columns[1], columns[2]] };
    const next = applyTableOverride(withFixed, { order: [], hidden: [], fixed: { '0': '' } });
    expect('fixed' in next.columns[0]).toBe(false);
  });

  it('固定按原始下标判定，重排后仍落到正确列', () => {
    const next = applyTableOverride({ columns }, { order: [2, 0, 1], hidden: [], fixed: { '0': 'left' } });
    // 重排后 c1 在第 2 位，固定仍跟着它
    expect(next.columns.map((c: any) => c.field)).toEqual(['c3', 'c1', 'c2']);
    expect(next.columns[1].fixed).toBe('left');
  });

  it('固定与隐藏同时生效：被隐藏的列不参与输出', () => {
    const next = applyTableOverride({ columns }, { order: [], hidden: [0], fixed: { '0': 'left', '1': 'right' } });
    expect(next.columns.map((c: any) => c.field)).toEqual(['c2', 'c3']);
    expect(next.columns[0].fixed).toBe('right');
  });

  it('快照读取：合法 fixed 保留；非法 fixed 只丢该字段，顺序与隐藏仍生效', () => {
    const ok = readPropOverrides({ table: { e1: { order: [], hidden: [], fixed: { '0': 'left' } } } });
    expect(ok.table.e1.fixed).toEqual({ '0': 'left' });

    // 固定值非法不足以让整条覆盖失效：顺序 / 隐藏是独立能力
    const bad = readPropOverrides({ table: { e1: { order: [1, 0], hidden: [2], fixed: { '0': 'middle' } } } });
    expect(bad.table.e1).toEqual({ order: [1, 0], hidden: [2] });
  });

  it('setTableFixed 返回新对象，且不动既有顺序与隐藏', () => {
    const base = { order: [2, 0, 1], hidden: [1] };
    const next = setTableFixed(base, 0, 'left');
    expect(next).not.toBe(base);
    expect(next.order).toEqual([2, 0, 1]);
    expect(next.hidden).toEqual([1]);
    expect(next.fixed).toEqual({ '0': 'left' });
    // 再取消同侧
    expect(setTableFixed(next, 0, '').fixed).toEqual({ '0': '' });
  });
});
