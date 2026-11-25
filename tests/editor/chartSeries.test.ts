import { describe, expect, it } from 'vitest';
import {
  chartSeriesSections,
  hasExplicitVisible,
  hasSortableSeries,
  isChartSeriesScriptLocked,
  isSeriesVisible,
  moveItem,
  resetSeriesVisible,
  toggleSeriesVisible,
} from '../../apps/editor/src/utils/chartSeries';

describe('moveItem · 拖拽排序的搬运', () => {
  it('往前挪', () => {
    const list = ['a', 'b', 'c', 'd'];
    expect(moveItem(list, 3, 1)).toBe(true);
    expect(list).toEqual(['a', 'd', 'b', 'c']);
  });

  it('往后挪', () => {
    const list = ['a', 'b', 'c'];
    expect(moveItem(list, 0, 2)).toBe(true);
    expect(list).toEqual(['b', 'c', 'a']);
  });

  it('同位置不搬运，也不产生撤销记录', () => {
    const list = ['a', 'b'];
    expect(moveItem(list, 1, 1)).toBe(false);
    expect(list).toEqual(['a', 'b']);
  });

  it('越界与负数一律拒绝，原数组不动', () => {
    const list = ['a', 'b'];
    expect(moveItem(list, -1, 0)).toBe(false);
    expect(moveItem(list, 0, 5)).toBe(false);
    expect(moveItem(list, 2, 0)).toBe(false);
    expect(list).toEqual(['a', 'b']);
  });

  it('非整数下标拒绝（拖拽 hover 可能算出小数）', () => {
    const list = ['a', 'b', 'c'];
    expect(moveItem(list, 0.5, 1)).toBe(false);
    expect(list).toEqual(['a', 'b', 'c']);
  });

  it('空数组不抛错', () => {
    expect(moveItem([], 0, 0)).toBe(false);
  });
});

describe('hasSortableSeries · 是否值得给排序入口', () => {
  it('任一图表有 2 个及以上系列 → 可排序', () => {
    expect(hasSortableSeries([{ series: [{}, {}] }])).toBe(true);
    expect(hasSortableSeries([{ series: [{}] }, { series: [{}, {}] }])).toBe(true);
  });

  it('所有图表都只有 0~1 个系列 → 不可排序', () => {
    expect(hasSortableSeries([{ series: [{}] }, { series: [] }])).toBe(false);
    expect(hasSortableSeries([])).toBe(false);
  });

  it('grids 不是数组、or 项是标量时不抛错', () => {
    expect(hasSortableSeries(undefined)).toBe(false);
    expect(hasSortableSeries('oops')).toBe(false);
    expect(hasSortableSeries([null, 3, { series: [{}, {}] }])).toBe(true);
  });
});

describe('isChartSeriesScriptLocked · 结构脚本锁', () => {
  it('脚本有内容且未禁用 → 锁定', () => {
    expect(isChartSeriesScriptLocked({ gridsScript: 'return []' })).toBe(true);
    expect(isChartSeriesScriptLocked({ gridsScript: 'return []', gridsScriptEnabled: true })).toBe(true);
  });

  it('显式禁用脚本 → 不锁定（脚本源码保留但没生效）', () => {
    expect(isChartSeriesScriptLocked({ gridsScript: 'return []', gridsScriptEnabled: false })).toBe(false);
  });

  it('没有脚本 / 只有空白 → 不锁定', () => {
    expect(isChartSeriesScriptLocked({})).toBe(false);
    expect(isChartSeriesScriptLocked({ gridsScript: '   \n ' })).toBe(false);
    expect(isChartSeriesScriptLocked(null)).toBe(false);
  });
});

describe('chartSeriesSections · 浮层展示模型', () => {
  it('按图表分组，节标题缺失时给序号兜底', () => {
    const sections = chartSeriesSections([
      {
        title: '持仓量价',
        series: [
          { name: '均价', type: 'line' },
          { name: '电量', type: 'bar' },
        ],
      },
      { series: [{ name: '单系列', type: 'bar' }] },
    ]);
    expect(sections[0].title).toBe('持仓量价');
    expect(sections[1].title).toBe('图表 2');
    // 是否可拖由「行数 ≥2」判定（统一模型后不再有 draggable 字段）
    expect(sections[0].rows.length).toBe(2);
    expect(sections[1].rows.length).toBe(1);
  });

  it('系列名缺失时回落「系列 N」，与右侧面板一致', () => {
    const sections = chartSeriesSections([{ series: [{}, { name: '' }] }]);
    expect(sections[0].rows.map((row) => row.name)).toEqual(['系列 1', '系列 2']);
  });

  it('类型映射成中文徽标，未知类型原样显示', () => {
    const sections = chartSeriesSections([{ series: [{ type: 'line' }, { type: 'bar' }, { type: 'heatmap' }, {}] }]);
    expect(sections[0].rows.map((row) => row.typeLabel)).toEqual(['折线', '柱状', 'heatmap', '柱状']);
  });

  it('保留接口字段与颜色，下标对应原数组', () => {
    const sections = chartSeriesSections([{ series: [{ field: 'cap', color: '#f00' }, { field: '' }] }]);
    expect(sections[0].rows[0]).toMatchObject({ index: 0, field: 'cap', color: '#f00' });
    expect(sections[0].rows[1]).toMatchObject({ index: 1, field: '', color: '' });
  });

  it('grids 本身非法时不抛错', () => {
    expect(chartSeriesSections(undefined)).toEqual([]);
    expect(chartSeriesSections('oops')).toEqual([]);
    expect(chartSeriesSections([null, 3])).toEqual([]);
  });

  it('中间有非法项时保留真实 gridIndex（排序要落对图表）', () => {
    const sections = chartSeriesSections([null, { title: 'B', series: [{}, {}] }]);
    expect(sections).toHaveLength(1);
    expect(sections[0].gridIndex).toBe(1);
    expect(sections[0].title).toBe('B');
  });
});

describe('系列显隐 · 三态语义', () => {
  const gridsWith = (series: any[]) => [{ title: 'A', series }];

  it('未设置时按显示处理（跟随接口 configField）', () => {
    expect(isSeriesVisible({})).toBe(true);
    expect(isSeriesVisible({ visible: undefined })).toBe(true);
    expect(hasExplicitVisible({})).toBe(false);
  });

  it('显式 false 才是隐藏', () => {
    expect(isSeriesVisible({ visible: false })).toBe(false);
    expect(hasExplicitVisible({ visible: false })).toBe(true);
  });

  it('toggle：显示中 → 写 false（隐藏），再点 → 写 true（强制显示）', () => {
    const grids = gridsWith([{ name: 's1' }]);
    expect(toggleSeriesVisible(grids, 0, 0)).toBe(true);
    expect(grids[0].series[0].visible).toBe(false);
    expect(toggleSeriesVisible(grids, 0, 0)).toBe(true);
    expect(grids[0].series[0].visible).toBe(true);
  });

  it('reset 回到「跟随接口」，不再是强制显示', () => {
    const grids = gridsWith([{ visible: true }]);
    expect(resetSeriesVisible(grids, 0, 0)).toBe(true);
    expect('visible' in grids[0].series[0]).toBe(false);
    expect(hasExplicitVisible(grids[0].series[0])).toBe(false);
  });

  it('下标越界 / 结构非法时安全返回 false', () => {
    expect(toggleSeriesVisible(undefined, 0, 0)).toBe(false);
    expect(toggleSeriesVisible([], 0, 0)).toBe(false);
    expect(toggleSeriesVisible(gridsWith([{}]), 5, 0)).toBe(false);
    expect(toggleSeriesVisible(gridsWith([{}]), 0, 9)).toBe(false);
    expect(resetSeriesVisible(gridsWith([{}]), 0, 9)).toBe(false);
  });

  it('展示模型带上显隐状态：visible 恒为布尔，三态由 explicitVisible 表达', () => {
    const sections = chartSeriesSections(gridsWith([{ visible: false }, {}, { visible: true }]));
    expect(sections[0].rows.map((row) => row.visible)).toEqual([false, true, true]);
    expect(sections[0].rows.map((row) => row.explicitVisible)).toEqual([true, false, true]);
  });
});
