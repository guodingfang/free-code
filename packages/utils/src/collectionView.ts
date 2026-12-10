/**
 * 列 / 系列的「展示覆盖」：排序、隐藏、固定。
 *
 * 两条硬约束：
 * 1. **在结构脚本之后应用** —— 脚本产出什么就排什么。改 `props.columns` 会被脚本整体覆盖。
 * 2. **按键不按下标** —— 脚本按页面变量换列时，下标会指到别的列（隐藏错列），键不会。
 *
 * 键缺失时的取向：新键追加末尾、失踪键忽略但保留在存储里（切回原视图能自动恢复）。
 */

import type { ChartGridView, TableColumnView } from '@free-code/types';

type Column = Record<string, any>;
type Series = Record<string, any>;
type Grid = Record<string, any>;

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

/** 同一数组里可能有多列同 field / 同 title：第 2 个起加 `#n` 后缀，保证键唯一且确定 */
function uniqueKey(base: string, index: number, seen: Map<string, number>): string {
  const count = seen.get(base) ?? 0;
  seen.set(base, count + 1);
  return count === 0 ? base : `${base}#${count}`;
}

export function columnKeyOf(column: Column, index: number): string {
  const base = text(column?.field) || text(column?.title) || `#${index}`;
  return base;
}

export function seriesKeyOf(series: Series, index: number): string {
  const field = text(series?.field);
  const type = text(series?.type);
  const name = text(series?.name);
  return [field, type, name].filter(Boolean).join('|') || `#${index}`;
}

export function gridKeyOf(grid: Grid, index: number): string {
  return text(grid?.title) || `#${index}`;
}

/** 分组 → 唯一键（同标题重复时第 2 个起加 `#n`） */
export function gridKeysOf(grids: Grid[]): string[] {
  const seen = new Map<string, number>();
  return grids.map((grid, index) => uniqueKey(gridKeyOf(grid, index), index, seen));
}

/** 列 → 唯一键（同 field / title 重复时第 2 个起加 `#n`） */
export function columnKeysOf(columns: Column[]): string[] {
  const seen = new Map<string, number>();
  return columns.map((column, index) => uniqueKey(columnKeyOf(column, index), index, seen));
}

export function seriesKeysOf(series: Series[]): string[] {
  const seen = new Map<string, number>();
  return series.map((item, index) => uniqueKey(seriesKeyOf(item, index), index, seen));
}

/** 按键重排：order 里命中不到 / 重复的键忽略，未出现的键按原始顺序追加末尾 */
function reorderByKey<T>(items: T[], keys: string[], order?: string[]): T[] {
  if (!order?.length) return items;
  const byKey = new Map(keys.map((key, index) => [key, items[index]]));
  const used = new Set<string>();
  const result: T[] = [];
  for (const key of order) {
    if (!byKey.has(key) || used.has(key)) continue;
    used.add(key);
    result.push(byKey.get(key)!);
  }
  keys.forEach((key, index) => {
    if (!used.has(key)) result.push(items[index]);
  });
  return result;
}

const safeArray = <T>(value: unknown): T[] =>
  Array.isArray(value) ? (value.filter((item) => item && typeof item === 'object') as T[]) : [];

/**
 * 应用表格列覆盖：隐藏 → 固定 → 排序。
 * 顺序不影响结果（各自按键寻址），但固定先做可以让「隐藏的列不参与固定」更好理解。
 */
export function applyColumnView(columns: unknown, view?: TableColumnView): Column[] {
  const list = safeArray<Column>(columns);
  if (!view || !list.length) return list;
  const keys = columnKeysOf(list);
  const hidden = new Set(view.hidden ?? []);
  const kept: Column[] = [];
  const keptKeys: string[] = [];
  list.forEach((column, index) => {
    const key = keys[index];
    if (hidden.has(key)) return;
    const side = view.fixed?.[key];
    if (side === undefined) {
      kept.push(column);
    } else if (side === '') {
      // 显式取消固定：删掉字段，而不是留空值
      const next = { ...column };
      delete next.fixed;
      kept.push(next);
    } else {
      kept.push({ ...column, fixed: side });
    }
    keptKeys.push(key);
  });
  return reorderByKey(kept, keptKeys, view.order);
}

/** 应用图表覆盖：先按 gridOrder 排分组，再在每个分组内隐藏 + 排序系列 */
export function applyChartView(grids: unknown, view?: ChartGridView): Grid[] {
  const list = safeArray<Grid>(grids);
  if (!view || !list.length) return list;

  const seenGrids = new Map<string, number>();
  const gridKeys = list.map((grid, index) => uniqueKey(gridKeyOf(grid, index), index, seenGrids));
  const byKey = new Map(gridKeys.map((key, index) => [key, list[index]]));

  const orderedKeys = view.gridOrder?.length
    ? view.gridOrder.filter((key, position, all) => byKey.has(key) && all.indexOf(key) === position)
    : [];
  const finalKeys = [...orderedKeys, ...gridKeys.filter((key) => !orderedKeys.includes(key))];

  return finalKeys.map((gridKey) => {
    const grid = byKey.get(gridKey)!;
    const series = safeArray<Series>(grid.series);
    if (!series.length) return grid;
    const type = text(grid?.type);
    const sectionKey = `${gridKey}${type ? `@${type}` : ''}`;
    const hidden = new Set(view.hidden?.[sectionKey] ?? view.hidden?.[gridKey] ?? []);
    const keys = seriesKeysOf(series);
    const kept: Series[] = [];
    const keptKeys: string[] = [];
    series.forEach((item, index) => {
      if (hidden.has(keys[index])) return;
      kept.push(item);
      keptKeys.push(keys[index]);
    });
    const order = view.seriesOrder?.[sectionKey] ?? view.seriesOrder?.[gridKey];
    return { ...grid, series: reorderByKey(kept, keptKeys, order) };
  });
}

/**
 * 旧格式（原始下标）→ 按键。只在读到历史本地快照时用；迁移失败就返回 undefined，
 * 宁可用脚本顺序，也不要把排序套到错误的列上。
 */
export function migrateColumnOverride(
  legacy: { order?: number[]; hidden?: number[]; fixed?: Record<string, 'left' | 'right' | ''> } | undefined,
  columns: unknown,
): TableColumnView | undefined {
  if (!legacy) return undefined;
  const keys = columnKeysOf(safeArray<Column>(columns));
  if (!keys.length) return undefined;
  const pick = (indexes?: number[]): string[] | undefined => {
    const picked = (indexes ?? []).filter((index) => index >= 0 && index < keys.length).map((index) => keys[index]);
    // 全越界 → 空数组也算「没有可用覆盖」，否则会写进一份什么都不做但占体积的配置
    return picked.length ? picked : undefined;
  };

  const order = pick(legacy.order);
  const hidden = pick(legacy.hidden);
  const fixed: Record<string, 'left' | 'right' | ''> = {};
  Object.entries(legacy.fixed ?? {}).forEach(([rawIndex, side]) => {
    const index = Number(rawIndex);
    if (Number.isInteger(index) && index >= 0 && index < keys.length) fixed[keys[index]] = side;
  });
  if (!order && !hidden && !Object.keys(fixed).length) return undefined;
  return {
    ...(order ? { order } : {}),
    ...(hidden ? { hidden } : {}),
    ...(Object.keys(fixed).length ? { fixed } : {}),
  };
}

export function migrateChartOverride(
  legacy: { gridOrder?: number[][]; hidden?: number[][]; chartGroupOrder?: number[] } | undefined,
  grids: unknown,
): ChartGridView | undefined {
  if (!legacy) return undefined;
  const list = safeArray<Grid>(grids);
  if (!list.length) return undefined;
  const seenGrids = new Map<string, number>();
  const gridKeys = list.map((grid, index) => uniqueKey(gridKeyOf(grid, index), index, seenGrids));

  // 分组顺序只认 `chartGroupOrder`（图表之间的顺序）。
  // ⚠️ `gridOrder` 是**每个图表内的系列顺序**（number[][]），拿它当分组顺序是错的。
  const validIndexes = (indexes: number[] | undefined, length: number): number[] =>
    (indexes ?? []).filter((index) => Number.isInteger(index) && index >= 0 && index < length);
  const groupIndexes = validIndexes(legacy.chartGroupOrder, gridKeys.length);
  const gridOrder = groupIndexes.length ? groupIndexes.map((index) => gridKeys[index]) : undefined;

  const hidden: Record<string, string[]> = {};
  const seriesOrder: Record<string, string[]> = {};

  legacy.hidden?.forEach((indexes, gridIndex) => {
    if (!indexes?.length || gridIndex >= list.length) return;
    const seriesKeys = seriesKeysOf(safeArray<Series>(list[gridIndex].series));
    const picked = validIndexes(indexes, seriesKeys.length).map((index) => seriesKeys[index]);
    if (picked.length) hidden[gridKeys[gridIndex]] = picked;
  });

  legacy.gridOrder?.forEach((indexes, gridIndex) => {
    if (!indexes?.length || gridIndex >= list.length) return;
    const seriesKeys = seriesKeysOf(safeArray<Series>(list[gridIndex].series));
    const picked = validIndexes(indexes, seriesKeys.length).map((index) => seriesKeys[index]);
    if (picked.length) seriesOrder[gridKeys[gridIndex]] = picked;
  });

  if (!gridOrder && !Object.keys(hidden).length && !Object.keys(seriesOrder).length) return undefined;
  return {
    ...(gridOrder ? { gridOrder } : {}),
    ...(Object.keys(hidden).length ? { hidden } : {}),
    ...(Object.keys(seriesOrder).length ? { seriesOrder } : {}),
  };
}

/**
 * 面板展示用：把键格式的隐藏集翻回**下标**。
 *
 * 面板要保留隐藏项（灰掉、可点回来），所以不能直接拿 applyColumnView 的结果（那里已经把隐藏项滤掉了）。
 */
export function columnsHiddenIndexes(columns: unknown, view?: TableColumnView): number[] {
  const list = safeArray<Column>(columns);
  if (!view?.hidden?.length || !list.length) return [];
  const hidden = new Set(view.hidden);
  return columnKeysOf(list)
    .map((key, index) => (hidden.has(key) ? index : -1))
    .filter((index) => index >= 0);
}

/** 图表版本：按 grid 分组返回各组的隐藏系列下标 */
export function gridsHiddenIndexes(grids: unknown, view?: ChartGridView): number[][] {
  const list = safeArray<Grid>(grids);
  const hiddenMap = view?.hidden;
  if (!hiddenMap || !list.length) return list.map(() => []);
  const keys = gridKeysOf(list);
  return list.map((grid, gridIndex) => {
    const gridKey = keys[gridIndex];
    const type = text(grid?.type);
    const hiddenKeys = hiddenMap[`${gridKey}@${type}`] ?? hiddenMap[gridKey] ?? [];
    if (!hiddenKeys.length) return [];
    const hidden = new Set(hiddenKeys);
    return seriesKeysOf(safeArray<Series>(grid.series))
      .map((key, index) => (hidden.has(key) ? index : -1))
      .filter((index) => index >= 0);
  });
}
