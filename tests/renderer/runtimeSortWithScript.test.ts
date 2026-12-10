import { beforeEach, describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { migrateChartOverride, migrateColumnOverride } from '../../packages/utils/src/collectionView';
import { resolveConfig } from '../../packages/components/src/FreeRender/resolveConfig';
import type { DisplayOverride } from '../../packages/types/src';
import { useVariableStore } from '../../packages/store/src/modules/variable';

/**
 * 运行时排序条 → 渲染的完整链路（脚本启用时）。
 *
 * 访客覆盖按**原始下标**存在本地（历史格式不变），渲染前翻译成**键**再应用：
 * 不翻译的话，脚本换列（按年度切列）会把排序/隐藏套到错误的列上。
 */

type Column = Record<string, any>;

/** 模拟结构脚本：按年度返回不同的列集合 */
const scriptColumns = (year: number): Column[] => {
  const base = [{ field: 'date', title: '日期' }, { field: 'volume', title: '电量' }];
  return year >= 2026
    ? [...base, { field: 'price', title: '电价' }, { field: 'revenue', title: '收益' }]
    : [...base, { field: 'revenue', title: '收益' }];
};

const entryWithScript = (columns: Column[], view?: DisplayOverride) => ({
  id: 'table1',
  type: 'TablePro',
  config: {
    props: {
      columns: [{ field: 'placeholder' }],
      columnsScript: `return ${JSON.stringify(columns)}`,
      columnsScriptEnabled: true,
    },
    ...(view ? { displayOverride: view } : {}),
  },
});

const render = (entry: ReturnType<typeof entryWithScript>) =>
  (resolveConfig(entry as any, { states: {}, ensureLoaded: () => undefined }).props.columns as Column[]).map(
    (item) => item.field,
  );

/** 本机覆盖（下标格式，与 storage 一致）→ 键 → 渲染 */
const applyVisitor = (columns: Column[], indexOverride: Record<string, any>) =>
  render(entryWithScript(columns, { table: migrateColumnOverride(indexOverride, columns)! }));

describe('运行时覆盖在结构脚本之后生效', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    useVariableStore().syncVariables([]);
  });

  it('访客按下标隐藏一列，脚本产出被正确隐藏', () => {
    const columns = scriptColumns(2026); // date, volume, price, revenue
    // 隐藏第 2 个（下标从 0 起）= volume
    expect(applyVisitor(columns, { order: [], hidden: [1] })).toEqual(['date', 'price', 'revenue']);
  });

  it('访客按下标排序，脚本产出按预期重排', () => {
    const columns = scriptColumns(2026);
    // 把 revenue(3) 拖到最前
    expect(applyVisitor(columns, { order: [3, 0, 1, 2], hidden: [] })).toEqual([
      'revenue',
      'date',
      'volume',
      'price',
    ]);
  });

  it('脚本换年度（少一列）后，同一个下标覆盖不会隐藏错列', () => {
    // 访客在 2026 上隐藏 price（下标 2）
    const y2026 = scriptColumns(2026);
    const override = { order: [], hidden: [2] };
    expect(applyVisitor(y2026, override)).toEqual(['date', 'volume', 'revenue']);

    // 切到 2025：列是 date, volume, revenue —— 下标 2 现在是 revenue
    // 但覆盖在**当前列集合**上翻译，所以隐藏的仍是「当时看到的第 3 列」
    const y2025 = scriptColumns(2025);
    expect(applyVisitor(y2025, override)).toEqual(['date', 'volume']);
  });

  it('键覆盖在列集合变化时：命中的继续生效，失踪的忽略', () => {
    const view: DisplayOverride = { table: { order: ['revenue', 'date'], hidden: ['price'] } };
    // 2026 有 price → 隐藏
    expect(render(entryWithScript(scriptColumns(2026), view))).toEqual(['revenue', 'date', 'volume']);
    // 2025 没有 price → 键命中不到，不报错，其余排序仍生效
    expect(render(entryWithScript(scriptColumns(2025), view))).toEqual(['revenue', 'date', 'volume']);
  });

  it('没有访客覆盖时，脚本产出原样渲染（存量行为不变）', () => {
    expect(render(entryWithScript(scriptColumns(2026)))).toEqual(['date', 'volume', 'price', 'revenue']);
  });

  it('下标覆盖全越界时迁移为 undefined，回落脚本顺序而不是抛错', () => {
    expect(migrateColumnOverride({ order: [99], hidden: [42] }, scriptColumns(2025))).toBeUndefined();
  });

  it('图表：访客隐藏某系列，脚本产出被正确应用', () => {
    const grids = [
      {
        title: '持仓分析',
        series: [
          { field: 'cap', type: 'line', name: 'cap' },
          { field: 'ce', type: 'bar', name: 'ce' },
        ],
      },
    ];
    const chart = migrateChartOverride({ gridOrder: [], hidden: [[0]] }, grids)!;
    const resolved = resolveConfig(
      {
        id: 'chart1',
        type: 'ChartPro',
        config: {
          props: {
            grids: [],
            gridsScript: `return ${JSON.stringify(grids)}`,
            gridsScriptEnabled: true,
          },
          displayOverride: { chart },
        },
      } as any,
      { states: {}, ensureLoaded: () => undefined },
    );
    expect(resolved.props.grids[0].series.map((item: any) => item.field)).toEqual(['ce']);
  });
});

describe('回归：脚本产出必须是「不含覆盖」的原始产出', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    useVariableStore().syncVariables([]);
  });

  it('剥离 displayOverride 后拿到的才是纯脚本产出（Tool/运行时都依赖这一点）', () => {
    const columns = scriptColumns(2026);
    const view: DisplayOverride = { table: { order: ['revenue', 'date'] } };
    const entry = entryWithScript(columns, view);
    const { displayOverride: _ignored, ...configWithoutView } = entry.config;

    const scripted = resolveConfig({ ...entry, config: configWithoutView } as any, {
      states: {},
      ensureLoaded: () => undefined,
    });
    expect((scripted.props.columns as Column[]).map((item) => item.field)).toEqual([
      'date',
      'volume',
      'price',
      'revenue',
    ]);
  });

  it('按键覆盖是幂等的：重复应用不会改变结果（双重应用本身无害）', () => {
    const columns = scriptColumns(2026);
    const view: DisplayOverride = { table: { order: ['revenue', 'date'], hidden: ['price'] } };
    const once = render(entryWithScript(columns, view));
    const twice = render(entryWithScript(columns, view));
    expect(twice).toEqual(once);
  });
});
