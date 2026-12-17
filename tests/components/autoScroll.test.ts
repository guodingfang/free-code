import { describe, expect, it } from 'vitest';
import {
  advanceAutoScrollIndex,
  clampPercent,
  contentLengthFor,
  moveAutoScrollIndex,
  resolveAutoScrollRows,
  resolveRankAccent,
  viewportExtentFor,
} from '../../packages/components/src/Functional/AutoScroll/logic';

describe('resolveAutoScrollRows 静态条目', () => {
  it('按 name / value / percent 映射，序号从 1 开始，过滤隐藏条目与非对象', () => {
    const rows = resolveAutoScrollRows({
      bound: false,
      items: [
        { name: 'A', value: 50 },
        { name: 'B', value: 25, percent: 80 },
        { name: 'C', value: 10, visible: false },
        null,
        3,
      ],
      total: 100,
      valueSuffix: '元',
    });
    expect(
      rows.map((row) => ({ rank: row.rank, label: row.label, valueText: row.valueText, percent: row.percent })),
    ).toEqual([
      { rank: 1, label: 'A', valueText: '50元', percent: 50 },
      { rank: 2, label: 'B', valueText: '25元', percent: 80 },
    ]);
  });

  it('没有占比字段时按 total 计算并夹紧到 0-100，空值显示 --', () => {
    const rows = resolveAutoScrollRows({
      bound: false,
      items: [{ name: '小', value: 30 }, { name: '大', value: 300 }, { name: '空' }],
      total: 100,
    });
    expect(rows.map((row) => row.percent)).toEqual([30, 100, 0]);
    expect(rows[2].valueText).toBe('--');
  });
});

describe('resolveAutoScrollRows 接口数据', () => {
  const apiData = {
    list: [
      { unitName: '甲', price: '100', ratio: '30' },
      { unitName: '乙', price: 250 },
      { unitName: '', price: null },
    ],
  };

  it('按字段映射取名称与数值，占比字段优先', () => {
    const rows = resolveAutoScrollRows({
      bound: true,
      apiData,
      dataField: 'list',
      nameField: 'unitName',
      valueField: 'price',
      percentField: 'ratio',
      total: 200,
      valueSuffix: '元/MWh',
    });
    expect(rows.map((row) => ({ label: row.label, valueText: row.valueText, percent: row.percent }))).toEqual([
      { label: '甲', valueText: '100元/MWh', percent: 30 },
      { label: '乙', valueText: '250元/MWh', percent: 100 },
      { label: '', valueText: '--', percent: 0 },
    ]);
    expect(rows[0].item).toBe(apiData.list[0]);
  });

  it('字段留空时按行内 name / value 取值，支持点号路径', () => {
    const rows = resolveAutoScrollRows({
      bound: true,
      apiData: [
        { name: '默认', value: '4' },
        { station: { name: '嵌套' }, value: 2 },
      ],
      nameField: 'station.name',
      valueField: 'value',
      total: 10,
    });
    expect(rows[0].label).toBe('');
    expect(rows[1].label).toBe('嵌套');
    expect(rows[1].percent).toBe(20);
  });

  it('切片数据不是数组时返回空列表', () => {
    expect(resolveAutoScrollRows({ bound: true, apiData: { list: 'bad' }, dataField: 'list' })).toEqual([]);
  });
});

describe('滚动索引与尺寸计算', () => {
  it('逐行步进：到达末尾时按 loop 回到开头或停在末尾', () => {
    expect(advanceAutoScrollIndex(0, 2, true)).toBe(1);
    expect(advanceAutoScrollIndex(2, 2, true)).toBe(0);
    expect(advanceAutoScrollIndex(2, 2, false)).toBe(2);
    expect(advanceAutoScrollIndex(0, 0, true)).toBe(0);
  });

  it('按方向移动并支持首尾反向操作', () => {
    expect(moveAutoScrollIndex(0, 2, -1, true)).toBe(2);
    expect(moveAutoScrollIndex(1, 2, 5, true)).toBe(0);
    expect(moveAutoScrollIndex(0, 2, -1, false)).toBe(0);
    expect(moveAutoScrollIndex(1, 2, 5, false)).toBe(2);
  });

  it('可视区与内容长度', () => {
    expect(viewportExtentFor(5, 44, 2)).toBe(228);
    expect(contentLengthFor(7, 44, 2)).toBe(322);
    expect(viewportExtentFor(0, 44, 2)).toBe(44);
  });

  it('前三名高亮只作用于前 3 行，关闭时返回 null', () => {
    expect(resolveRankAccent(0, true)).toMatchObject({
      iconKey: 'top1Icon',
      colorVar: 'var(--danger-color)',
    });
    expect(resolveRankAccent(1, true)?.iconKey).toBe('top2Icon');
    expect(resolveRankAccent(2, true)?.iconKey).toBe('top3Icon');
    expect(resolveRankAccent(3, true)).toBeNull();
    expect(resolveRankAccent(0, false)).toBeNull();
  });

  it('占比夹紧', () => {
    expect(clampPercent('50')).toBe(50);
    expect(clampPercent(-5)).toBe(0);
    expect(clampPercent(150)).toBe(100);
    expect(clampPercent('abc')).toBe(0);
    expect(clampPercent(undefined)).toBe(0);
  });
});
