import { beforeEach, describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import {
  applyChartView,
  applyColumnView,
  migrateChartOverride,
  migrateColumnOverride,
} from '../../packages/utils/src/collectionView';
import type { ChartGridView, TableColumnView } from '../../packages/types/src';
import { resolveConfig } from '../../packages/components/src/FreeRender/resolveConfig';
import { useDictStore } from '../../packages/store/src/modules/dict';
import { useVariableStore } from '../../packages/store/src/modules/variable';

/**
 * 展示覆盖（排序 / 隐藏 / 固定）按键生效，且在结构脚本**之后**应用。
 *
 * 重点是把「脚本按页面变量换列」这个真实场景跑一遍：
 * 新增列、删除列、整套换掉、切回去 —— 每种都不能把排序套到错误的列上。
 */

type Column = Record<string, any>;

const column = (field: string, title = field, extra: Column = {}): Column => ({ field, title, ...extra });

/** 模拟结构脚本：按年度返回不同的列集合 */
function scriptColumns(year: number): Column[] {
  const base = [column('date', '日期'), column('volume', '电量')];
  if (year >= 2026) return [...base, column('price', '电价'), column('revenue', '收益')];
  return [...base, column('revenue', '收益')];
}

const fieldsOf = (columns: Column[]) => columns.map((item) => item.field);

describe('表格列展示覆盖（按键）', () => {
  it('基本排序与隐藏', () => {
    const view: TableColumnView = { order: ['revenue', 'date', 'volume'], hidden: ['volume'] };
    expect(fieldsOf(applyColumnView(scriptColumns(2025), view))).toEqual(['revenue', 'date']);
  });

  it('脚本新增列：追加到末尾，其余顺序不变', () => {
    const ordered: TableColumnView = { order: ['revenue', 'volume', 'date'] };
    const before = applyColumnView(scriptColumns(2025), ordered);
    expect(fieldsOf(before)).toEqual(['revenue', 'volume', 'date']);

    // 2026 多出 price：只能追加末尾，不能插进已有顺序里
    const after = applyColumnView(scriptColumns(2026), ordered);
    expect(fieldsOf(after)).toEqual(['revenue', 'volume', 'date', 'price']);
  });

  it('脚本删除列：其余相对顺序不变，不错位', () => {
    const view: TableColumnView = { order: ['revenue', 'price', 'volume', 'date'], hidden: ['price'] };
    // 2026 有 price，被隐藏
    expect(fieldsOf(applyColumnView(scriptColumns(2026), view))).toEqual(['revenue', 'volume', 'date']);
    // 切到 2025：price 不存在，键命中不到 → 直接忽略，其余仍是同一相对顺序
    expect(fieldsOf(applyColumnView(scriptColumns(2025), view))).toEqual(['revenue', 'volume', 'date']);
  });

  it('整套换掉时回落脚本顺序，不报错也不留空', () => {
    const view: TableColumnView = { order: ['a', 'b'], hidden: ['b'] };
    const swapped = [column('x', 'X'), column('y', 'Y')];
    expect(fieldsOf(applyColumnView(swapped, view))).toEqual(['x', 'y']);
  });

  it('删掉再切回来：原来的排序与隐藏自动恢复', () => {
    const view: TableColumnView = { order: ['revenue', 'date', 'volume'], hidden: ['volume'] };
    const y2025 = fieldsOf(applyColumnView(scriptColumns(2025), view));
    // 切到完全不同的结构
    applyColumnView([column('x'), column('y')], view);
    // 再切回 2025
    expect(fieldsOf(applyColumnView(scriptColumns(2025), view))).toEqual(y2025);
  });

  it('隐藏过的列被脚本删掉再回来，仍然是隐藏的', () => {
    const view: TableColumnView = { hidden: ['price'] };
    expect(fieldsOf(applyColumnView(scriptColumns(2026), view))).not.toContain('price');
    expect(fieldsOf(applyColumnView(scriptColumns(2025), view))).not.toContain('price');
    expect(fieldsOf(applyColumnView(scriptColumns(2026), view))).not.toContain('price');
  });

  it('固定：设置 / 取消 / 列不在时不影响其他列', () => {
    const view: TableColumnView = { fixed: { date: 'left', price: 'right' } };
    const y2026 = applyColumnView(scriptColumns(2026), view);
    expect(y2026[0].fixed).toBe('left');
    expect(y2026.find((item) => item.field === 'price')?.fixed).toBe('right');

    // 2025 没有 price：其他列仍正常，不会抛错
    const y2025 = applyColumnView(scriptColumns(2025), view);
    expect(y2025[0].fixed).toBe('left');

    // 空串 = 显式取消固定
    const cleared = applyColumnView(
      [column('date', '日期', { fixed: 'left' })],
      { fixed: { date: '' } },
    );
    expect(cleared[0].fixed).toBeUndefined();
  });

  it('重复 field / title 的键不冲突（第 2 个起加 #n）', () => {
    const dup = [column('amount', '金额'), column('amount', '金额'), column('amount', '金额')];
    const view: TableColumnView = { order: ['amount#2', 'amount', 'amount#1'], hidden: ['amount#1'] };
    const result = applyColumnView(dup, view);
    // 隐藏掉第二个，剩下两个，顺序按 order
    expect(result).toHaveLength(2);
    expect(result[0].title).toBe('金额');
  });

  it('幂等：连续应用两次结果一致', () => {
    const view: TableColumnView = { order: ['revenue', 'date'] };
    const once = applyColumnView(scriptColumns(2026), view);
    const twice = applyColumnView(once, view);
    expect(fieldsOf(twice)).toEqual(fieldsOf(once));
  });

  it('空覆盖 / 空数组 / 非对象项都安全', () => {
    expect(fieldsOf(applyColumnView(scriptColumns(2025), {}))).toEqual(['date', 'volume', 'revenue']);
    expect(applyColumnView([], { order: ['a'] })).toEqual([]);
    expect(applyColumnView([null, 1, 'x'], { order: ['a'] })).toEqual([]);
  });
});

describe('旧快照迁移（下标 → 键）', () => {
  it('按下标翻译成键', () => {
    const columns = scriptColumns(2025);
    const migrated = migrateColumnOverride({ order: [2, 0], hidden: [1], fixed: { 0: 'left' } }, columns);
    expect(migrated).toEqual({ order: ['revenue', 'date'], hidden: ['volume'], fixed: { date: 'left' } });
  });

  it('越界下标直接丢弃（脚本换列后长度不同）', () => {
    const migrated = migrateColumnOverride({ order: [0, 9], hidden: [5] }, scriptColumns(2025));
    expect(migrated).toEqual({ order: ['date'] });
  });

  it('没有可用下标时返回 undefined（宁可用脚本顺序）', () => {
    expect(migrateColumnOverride({ order: [], hidden: [] }, scriptColumns(2025))).toBeUndefined();
    expect(migrateColumnOverride(undefined, scriptColumns(2025))).toBeUndefined();
    expect(migrateColumnOverride({ order: [0] }, [])).toBeUndefined();
  });

  it('迁移结果与直接用键写的覆盖效果一致', () => {
    const columns = scriptColumns(2025);
    const migrated = migrateColumnOverride({ order: [2, 1, 0] }, columns)!;
    expect(fieldsOf(applyColumnView(columns, migrated))).toEqual(['revenue', 'volume', 'date']);
  });
});

describe('图表系列展示覆盖（按键）', () => {
  const grids = (series: string[]) => [
    { title: '持仓分析', series: series.map((field) => ({ field, type: 'line', name: field })) },
    { title: '偏差', series: [{ field: 'dev', type: 'bar', name: '偏差' }] },
  ];

  it('分组顺序 + 系列顺序 + 隐藏', () => {
    const view: ChartGridView = {
      gridOrder: ['偏差', '持仓分析'],
      seriesOrder: { 持仓分析: ['b|line|b', 'a|line|a'] },
      hidden: { 持仓分析: ['c|line|c'] },
    };
    const result = applyChartView(grids(['a', 'b', 'c']), view);
    expect(result.map((grid) => grid.title)).toEqual(['偏差', '持仓分析']);
    expect(result[1].series.map((item: any) => item.field)).toEqual(['b', 'a']);
  });

  it('脚本换系列后：新系列追加末尾、消失的系列忽略', () => {
    const view: ChartGridView = { seriesOrder: { 持仓分析: ['c|line|c', 'a|line|a'] } };
    const before = applyChartView(grids(['a', 'b', 'c']), view);
    expect(before[0].series.map((item: any) => item.field)).toEqual(['c', 'a', 'b']);

    const after = applyChartView(grids(['a', 'd']), view);
    expect(after[0].series.map((item: any) => item.field)).toEqual(['a', 'd']);
  });

  it('分组标题变了会回落脚本顺序，不抛错', () => {
    const view: ChartGridView = { gridOrder: ['偏差'] };
    const renamed = [{ title: '新分组', series: [{ field: 'x', type: 'line', name: 'x' }] }];
    expect(applyChartView(renamed, view).map((grid) => grid.title)).toEqual(['新分组']);
  });

  it('旧下标迁移：分组顺序用 chartGroupOrder，系列顺序用 gridOrder', () => {
    const migrated = migrateChartOverride(
      { chartGroupOrder: [1, 0], gridOrder: [[1, 0]], hidden: [[1]] },
      grids(['a', 'b']),
    );
    expect(migrated).toEqual({
      gridOrder: ['偏差', '持仓分析'],
      hidden: { 持仓分析: ['b|line|b'] },
      seriesOrder: { 持仓分析: ['b|line|b', 'a|line|a'] },
    });
  });

  it('只有 gridOrder 时不会被误当成分组顺序', () => {
    // 这是修掉的那个 bug：gridOrder 是「每组内的系列顺序」
    const migrated = migrateChartOverride({ gridOrder: [[1, 0]] }, grids(['a', 'b']));
    expect(migrated?.gridOrder).toBeUndefined();
    expect(migrated?.seriesOrder?.持仓分析).toEqual(['b|line|b', 'a|line|a']);
  });
});

describe('与结构脚本的配合（resolveConfig 顺序）', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    // 脚本上下文会读变量，确保 pinia 已激活
    useVariableStore().syncVariables([]);
    void useDictStore();
  });

  const entryWith = (props: Record<string, any>, displayOverride?: Record<string, any>) => ({
    id: 'table1',
    type: 'TablePro',
    config: { props, ...(displayOverride ? { displayOverride } : {}) },
  });

  it('结构脚本产出会覆盖静态列；覆盖层在脚本之后仍然生效', () => {
    const entry = entryWith(
      {
        columns: [column('staticOnly', '静态列')],
        // 脚本把列换成日期/电量/收益 —— 排序必须作用在这份产出上
        columnsScript: "return [{ field: 'date' }, { field: 'volume' }, { field: 'revenue' }]",
        columnsScriptEnabled: true,
      },
      { table: { order: ['revenue', 'date'], hidden: ['volume'] } },
    );
    const resolved = resolveConfig(entry as any, { states: {}, ensureLoaded: () => undefined });
    expect(fieldsOf(resolved.props.columns)).toEqual(['revenue', 'date']);
  });

  it('脚本关闭时静态列 + 覆盖层同样生效（存量页面行为不变）', () => {
    const entry = entryWith(
      {
        columns: [column('a', 'A'), column('b', 'B')],
        columnsScript: 'return []',
        columnsScriptEnabled: false,
      },
      { table: { order: ['b', 'a'] } },
    );
    const resolved = resolveConfig(entry as any, { states: {}, ensureLoaded: () => undefined });
    expect(fieldsOf(resolved.props.columns)).toEqual(['b', 'a']);
  });

  it('没有 displayOverride 时结果与脚本产出一致', () => {
    const entry = entryWith({
      columns: [column('staticOnly')],
      columnsScript: "return [{ field: 'date' }, { field: 'volume' }]",
      columnsScriptEnabled: true,
    });
    const resolved = resolveConfig(entry as any, { states: {}, ensureLoaded: () => undefined });
    expect(fieldsOf(resolved.props.columns)).toEqual(['date', 'volume']);
  });

  it('图表：gridsScript 产出 + 系列覆盖', () => {
    const entry = entryWith(
      {
        grids: [],
        gridsScript:
          "return [{ title: '持仓分析', series: [{ field: 'a', type: 'line' }, { field: 'b', type: 'line' }] }]",
        gridsScriptEnabled: true,
      },
      { chart: { seriesOrder: { 持仓分析: ['b|line', 'a|line'] } } },
    );
    const resolved = resolveConfig(entry as any, { states: {}, ensureLoaded: () => undefined });
    expect(resolved.props.grids[0].series.map((item: any) => item.field)).toEqual(['b', 'a']);
  });
});
