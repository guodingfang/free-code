import { beforeEach, describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { readFileSync } from 'node:fs';
import {
  applyChartView,
  gridKeysOf,
  gridsHiddenIndexes,
  migrateChartOverride,
  seriesKeysOf,
} from '../../packages/utils/src/collectionView';
import { resolveConfig } from '../../packages/components/src/FreeRender/resolveConfig';
import { chartOrderSections } from '../../packages/ui/src/CanvasTool/sortRows';
import type { ChartGridView } from '../../packages/types/src';
import { useDictStore } from '../../packages/store/src/modules/dict';
import { useVariableStore } from '../../packages/store/src/modules/variable';

/**
 * 用**真实页面 schema**（营收总览的 ChartPro）跑一遍编辑器拖动的完整链路：
 * 脚本产出 → 面板展示 → 拖动写覆盖 → 再解析。
 *
 * 目的：把「拖不动」拆成可判断的两段 —— 纯逻辑错，还是 UI/响应式错。
 */

const page = JSON.parse(readFileSync('/tmp/page-detail.json', 'utf8')).data as any;
const chartEntry = page.elementsMap['ChartPro_5iuem1i55x'];
const hasFixture = Boolean(chartEntry?.config?.props?.gridsScript);

const dataStore = { states: {}, ensureLoaded: () => undefined };

/** 剥离 displayOverride 后的纯脚本产出（Tool.tsx 对 scriptedProps 的定义） */
function scriptedProps(): Record<string, any> {
  const { displayOverride: _ignored, ...configWithoutView } = chartEntry.config;
  return resolveConfig({ ...chartEntry, config: configWithoutView }, dataStore as any).props as Record<string, any>;
}

/** 带覆盖的最终渲染 props（画布看到的东西） */
function renderedProps(view?: ChartGridView): Record<string, any> {
  const entry = view
    ? { ...chartEntry, config: { ...chartEntry.config, displayOverride: { chart: view } } }
    : chartEntry;
  return resolveConfig(entry, dataStore as any).props as Record<string, any>;
}

const titles = (props: Record<string, any>) => (props.grids as any[]).map((grid) => grid.title);
const fieldsOfGrid = (props: Record<string, any>, index: number) =>
  ((props.grids as any[])[index].series as any[]).map((item) => item.field);

describe.skipIf(!hasFixture)('真实 schema：营收总览的脚本图表', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    const variableStore = useVariableStore();
    variableStore.seedDefaults(page.variables);
    variableStore.syncVariables(page.variables);
    void useDictStore();
  });

  it('脚本产出 3 个分组（与界面一致）', () => {
    const props = scriptedProps();
    expect(titles(props)).toEqual(['持仓量价分析', '偏差', '持仓电费分析']);
    expect(fieldsOfGrid(props, 0)).toHaveLength(5);
    expect(fieldsOfGrid(props, 1)).toHaveLength(1);
  });

  it('分组键稳定可复用', () => {
    const keys = gridKeysOf(scriptedProps().grids);
    expect(keys).toEqual(['持仓量价分析', '偏差', '持仓电费分析']);
    // 二次解析仍是同一批键 —— 面板拖动全靠它
    expect(gridKeysOf(scriptedProps().grids)).toEqual(keys);
  });

  it('模拟「把第 0 组拖到第 2 组」：覆盖写进去后渲染顺序真的变了', () => {
    const before = titles(scriptedProps());
    const keys = gridKeysOf(scriptedProps().grids);

    // Tool.tsx 的 reorderGrids：在展示顺序上挪一位
    const moved = [...keys];
    const [taken] = moved.splice(0, 1);
    moved.splice(2, 0, taken);
    const view: ChartGridView = { gridOrder: moved };

    expect(titles(renderedProps(view))).toEqual([before[1], before[2], before[0]]);
  });

  it('模拟「隐藏第 0 组的第 2 条系列」：渲染里真的少了它', () => {
    const props = scriptedProps();
    const gridKey = gridKeysOf(props.grids)[0];
    const seriesKeys = seriesKeysOf(props.grids[0].series);
    const view: ChartGridView = { hidden: { [gridKey]: [seriesKeys[2]] } };

    const after = renderedProps(view);
    expect(fieldsOfGrid(after, 0)).toHaveLength(4);
    expect(fieldsOfGrid(after, 0)).not.toContain(props.grids[0].series[2].field);
  });

  it('模拟「组内系列换序」', () => {
    const props = scriptedProps();
    const gridKey = gridKeysOf(props.grids)[0];
    const keys = seriesKeysOf(props.grids[0].series);
    const swapped = [keys[1], keys[0], ...keys.slice(2)];
    const view: ChartGridView = { seriesOrder: { [gridKey]: swapped } };

    const after = fieldsOfGrid(renderedProps(view), 0);
    expect(after.slice(0, 2)).toEqual([props.grids[0].series[1].field, props.grids[0].series[0].field]);
  });

  it('面板展示 = 脚本产出 + 覆盖（两者一致才是「看到的」）', () => {
    const view: ChartGridView = { gridOrder: ['偏差', '持仓量价分析', '持仓电费分析'] };
    const shown = applyChartView(scriptedProps().grids, view);
    expect(shown.map((grid) => grid.title)).toEqual(titles(renderedProps(view)));
  });

  it('旧下标覆盖能迁移到这批键上（分组顺序用 chartGroupOrder，不是 gridOrder）', () => {
    const props = scriptedProps();
    const migrated = migrateChartOverride(
      { chartGroupOrder: [2, 0, 1], gridOrder: [[2, 0, 1]], hidden: [[0]] },
      props.grids,
    );
    // 分组顺序来自 chartGroupOrder
    expect(migrated?.gridOrder).toEqual(['持仓电费分析', '持仓量价分析', '偏差']);
    // 系列顺序来自 gridOrder[0]，挂在第 0 组
    const seriesKeys = seriesKeysOf(props.grids[0].series);
    expect(migrated?.seriesOrder?.['持仓量价分析']).toEqual([seriesKeys[2], seriesKeys[0], seriesKeys[1]]);
    expect(Object.values(migrated?.hidden ?? {})[0]).toEqual([seriesKeys[0]]);
  });
});

describe.skipIf(!hasFixture)('真实 schema：模拟 Tool.tsx 拖动 handler（patchChart 闭环）', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    const variableStore = useVariableStore();
    variableStore.seedDefaults(page.variables);
    variableStore.syncVariables(page.variables);
    void useDictStore();
  });

  /** 与 Tool.tsx 的 patchChart 同构：展示顺序上挪一位 → 写回键顺序 */
  const moveKeys = (keys: string[], from: number, to: number): string[] => {
    const next = [...keys];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    return next;
  };

  it('组内换序：onReorder(gridIndex=0, from=0, to=2) 落到正确键上', () => {
    const gridKey = gridKeysOf(scriptedProps().grids)[0];
    const keys = seriesKeysOf(scriptedProps().grids[0].series);
    // OrderPanel 给的 from/to 就是 section.rows 的位置，而 rows 的 index 就是 series 下标
    const next: ChartGridView = { seriesOrder: { [gridKey]: moveKeys(keys, 0, 2) } };

    const after = fieldsOfGrid(renderedProps(next), 0);
    expect(after[2]).toBe(scriptedProps().grids[0].series[0].field);
  });

  it('分组换序：onReorderSection(from=0, to=2) 落到正确键上', () => {
    const keys = gridKeysOf(scriptedProps().grids);
    const view: ChartGridView = { gridOrder: moveKeys(keys, 0, 2) };
    const after = titles(renderedProps(view));
    expect(after[2]).toBe(keys[0]);
    expect(after).toHaveLength(3);
  });

  it('连续两次拖动：第二次基于第一次的结果继续累计，不会回退', () => {
    const gridKey = gridKeysOf(scriptedProps().grids)[0];
    const original = seriesKeysOf(scriptedProps().grids[0].series);

    const first: ChartGridView = { seriesOrder: { [gridKey]: moveKeys(original, 0, 1) } };
    const afterFirst = fieldsOfGrid(renderedProps(first), 0);

    // 第二次：在当前展示顺序上再挪一次（模拟用户又拖了一次）
    const secondKeys = seriesKeysOf(applyChartView(scriptedProps().grids, first)[0].series);
    const second: ChartGridView = { seriesOrder: { ...first.seriesOrder, [gridKey]: moveKeys(secondKeys, 0, 2) } };
    const afterSecond = fieldsOfGrid(renderedProps(second), 0);

    expect(afterSecond).not.toEqual(afterFirst);
    expect([...afterSecond].sort()).toEqual([...original.map((k) => k.split('|')[0])].sort());
  });
});

describe.skipIf(!hasFixture)('面板展示：隐藏项必须保留（否则点不回来）', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    const variableStore = useVariableStore();
    variableStore.seedDefaults(page.variables);
    variableStore.syncVariables(page.variables);
    void useDictStore();
  });

  it('隐藏一条系列后：画布少一条，但面板仍能看到它（灰态）', () => {
    const props = scriptedProps();
    const gridKey = gridKeysOf(props.grids)[0];
    const seriesKeys = seriesKeysOf(props.grids[0].series);
    const view: ChartGridView = { hidden: { [gridKey]: [seriesKeys[1]] } };

    // 画布：少一条
    expect(fieldsOfGrid(renderedProps(view), 0)).toHaveLength(4);

    // 面板：顺序/固定覆盖、不滤 hidden → 仍 5 条
    const panelGrids = applyChartView(props.grids, {
      ...(view.gridOrder ? { gridOrder: view.gridOrder } : {}),
      ...(view.seriesOrder ? { seriesOrder: view.seriesOrder } : {}),
    });
    expect(panelGrids[0].series).toHaveLength(5);

    // 隐藏下标能正确翻出来，供面板置灰
    expect(gridsHiddenIndexes(panelGrids, view)[0]).toEqual([1]);
  });

  it('多组时只灰对应组', () => {
    const props = scriptedProps();
    const keys = gridKeysOf(props.grids);
    const view: ChartGridView = { hidden: { [keys[1]]: [seriesKeysOf(props.grids[1].series)[0]] } };
    const panelGrids = applyChartView(props.grids, {});
    const indexes = gridsHiddenIndexes(panelGrids, view);
    expect(indexes[0]).toEqual([]);
    expect(indexes[1]).toEqual([0]);
    expect(indexes[2]).toEqual([]);
  });
});

describe.skipIf(!hasFixture)('图表分组换序（两端一致）', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    const variableStore = useVariableStore();
    variableStore.seedDefaults(page.variables);
    variableStore.syncVariables(page.variables);
    void useDictStore();
  });

  it('chartGroupOrder 参与渲染顺序', () => {
    const keys = gridKeysOf(scriptedProps().grids);
    const view: ChartGridView = { gridOrder: [keys[2], keys[0], keys[1]] };
    expect(titles(renderedProps(view))).toEqual([keys[2], keys[0], keys[1]]);
  });

  it('chartGroupOrder 也参与面板顺序（两端展示一致）', () => {
    const props = scriptedProps();
    const keys = gridKeysOf(props.grids);
    const sections = chartOrderSections(props.grids, { sectionOrder: [2, 0, 1] });
    expect(sections.map((section) => section.title)).toEqual([keys[2], keys[0], keys[1]]);
    // 面板顺序 = 画布顺序
    expect(sections.map((section) => section.title)).toEqual(titles(renderedProps({ gridOrder: [keys[2], keys[0], keys[1]] })));
  });

  it('迁移：chartGroupOrder（下标）→ gridOrder（键），且不误吞 gridOrder', () => {
    const props = scriptedProps();
    const keys = gridKeysOf(props.grids);
    const seriesKeys = seriesKeysOf(props.grids[0].series);

    const migrated = migrateChartOverride(
      { chartGroupOrder: [2, 0, 1], gridOrder: [[1, 0]], hidden: [[2]] },
      props.grids,
    )!;

    // 分组顺序来自 chartGroupOrder
    expect(migrated.gridOrder).toEqual([keys[2], keys[0], keys[1]]);
    // 系列顺序来自 gridOrder[0]，挂在第 0 组上
    expect(migrated.seriesOrder?.[keys[0]]).toEqual([seriesKeys[1], seriesKeys[0]]);
    // 隐藏来自 hidden[0]
    expect(migrated.hidden?.[keys[0]]).toEqual([seriesKeys[2]]);
  });

  it('越界分组下标被丢弃，不会打乱顺序', () => {
    const props = scriptedProps();
    const keys = gridKeysOf(props.grids);
    const migrated = migrateChartOverride({ chartGroupOrder: [99, 0] }, props.grids)!;
    expect(migrated.gridOrder).toEqual([keys[0]]);
  });
});
