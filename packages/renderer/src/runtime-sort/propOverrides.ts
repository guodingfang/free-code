/**
 * 访客对单个组件内部「图表系列 / 表格列」的顺序与显隐覆盖。
 *
 * 只存**原始下标**（不存业务键）：页面数据改了以后越界下标会被忽略，
 * 最差情况是回到原始顺序，不会把别人的页面搞乱。所有覆盖只落访客浏览器。
 */

export interface ChartSeriesOverride {
  /** 每个图表的系列顺序（原始下标数组） */
  gridOrder: number[][];
  /** 每个图表里被隐藏的系列（原始下标） */
  hidden: number[][];
  /**
   * **图表之间**的顺序（原始下标）。
   * 注意别和 `gridOrder` 混：那个是「每个图表内的系列顺序」。
   */
  chartGroupOrder?: number[];
}

export interface TableColumnOverride {
  order: number[];
  hidden: number[];
  /**
   * 访客改的列固定：键是**原始下标**，值是 left / right / ''（空串 = 显式取消固定）。
   * 与 hidden 一样只落本机，不回写页面。
   */
  fixed?: Record<string, 'left' | 'right' | ''>;
}

export interface PropOverrides {
  chart: Record<string, ChartSeriesOverride>;
  table: Record<string, TableColumnOverride>;
  /** 其余内部有序列表（数据项 / 描述条目 / 步骤…）；键是 `ORDERABLE_LISTS` 的 key */
  lists?: Record<string, Record<string, { order: number[]; hidden: number[] }>>;
}

export const EMPTY_PROP_OVERRIDES: PropOverrides = { chart: {}, table: {} };

/** 固定映射校验：只认 left / right / ''，其余整条丢弃 */
function readFixedMap(raw: unknown): Record<string, 'left' | 'right' | ''> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const result: Record<string, 'left' | 'right' | ''> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!key) return null;
    if (value !== 'left' && value !== 'right' && value !== '') return null;
    result[key] = value;
  }
  return Object.keys(result).length ? result : null;
}

const isIndexArray = (value: unknown): value is number[] =>
  Array.isArray(value) && value.every((item) => Number.isInteger(item) && item >= 0);

/** 读取时校验：结构不对就整条丢弃，宁可用原始顺序 */
export function readPropOverrides(raw: unknown): PropOverrides {
  const result: PropOverrides = { chart: {}, table: {} };
  if (!raw || typeof raw !== 'object') return result;
  const source = raw as Record<string, unknown>;

  const chart = source.chart;
  if (chart && typeof chart === 'object' && !Array.isArray(chart)) {
    for (const [id, value] of Object.entries(chart as Record<string, unknown>)) {
      if (!id || !value || typeof value !== 'object') continue;
      const entry = value as Record<string, unknown>;
      if (!Array.isArray(entry.gridOrder) || !Array.isArray(entry.hidden)) continue;
      if (!entry.gridOrder.every(isIndexArray) || !entry.hidden.every(isIndexArray)) continue;
      const chartGroupOrder = isIndexArray(entry.chartGroupOrder) ? (entry.chartGroupOrder as number[]) : undefined;
      result.chart[id] = {
        gridOrder: entry.gridOrder as number[][],
        hidden: entry.hidden as number[][],
        ...(chartGroupOrder ? { chartGroupOrder } : {}),
      };
    }
  }

  const table = source.table;
  if (table && typeof table === 'object' && !Array.isArray(table)) {
    for (const [id, value] of Object.entries(table as Record<string, unknown>)) {
      if (!id || !value || typeof value !== 'object') continue;
      const entry = value as Record<string, unknown>;
      if (!isIndexArray(entry.order) || !isIndexArray(entry.hidden)) continue;
      result.table[id] = {
        order: entry.order,
        hidden: entry.hidden,
        ...(readFixedMap(entry.fixed) ? { fixed: readFixedMap(entry.fixed)! } : {}),
      };
    }
  }

  // 其余内部有序列表：可选；结构不对就整条丢弃
  const lists = source.lists;
  if (lists && typeof lists === 'object' && !Array.isArray(lists)) {
    const read: Record<string, Record<string, { order: number[]; hidden: number[] }>> = {};
    for (const [id, perElement] of Object.entries(lists as Record<string, unknown>)) {
      if (!id || !perElement || typeof perElement !== 'object' || Array.isArray(perElement)) continue;
      const entryLists: Record<string, { order: number[]; hidden: number[] }> = {};
      for (const [listKey, value] of Object.entries(perElement as Record<string, unknown>)) {
        if (!listKey || !value || typeof value !== 'object') continue;
        const entry = value as Record<string, unknown>;
        if (!isIndexArray(entry.order) || !isIndexArray(entry.hidden)) continue;
        entryLists[listKey] = { order: entry.order as number[], hidden: entry.hidden as number[] };
      }
      if (Object.keys(entryLists).length) read[id] = entryLists;
    }
    if (Object.keys(read).length) result.lists = read;
  }

  return result;
}

/** 按下标重排：越界 / 重复下标一律忽略，剩下的保持原始相对顺序 */
function reorderByIndex<T>(list: T[], order: number[] | undefined): T[] {
  if (!order?.length) return list;
  const used = new Set<number>();
  const result: T[] = [];
  for (const index of order) {
    if (index < 0 || index >= list.length || used.has(index)) continue;
    used.add(index);
    result.push(list[index]);
  }
  for (let index = 0; index < list.length; index += 1) {
    if (!used.has(index)) result.push(list[index]);
  }
  return result;
}

const safeArray = (value: unknown): any[] =>
  Array.isArray(value) ? value.filter((item) => item && typeof item === 'object') : [];

/**
 * 应用图表覆盖：先按原始下标滤掉隐藏项，再按原始下标重排。
 *
 * 顺序与隐藏都以**原始下标**为基准，所以必须带着下标搬运；
 * 先压缩数组再重排会让目标下标错位。
 */
export function applyChartOverride(props: Record<string, any>, override?: ChartSeriesOverride): Record<string, any> {
  const grids = safeArray(props?.grids);
  if (!override || !grids.length) return props;
  const nextGrids = grids.map((grid, gridIndex) => {
    const series = safeArray(grid?.series);
    const hidden = new Set(override.hidden[gridIndex] ?? []);
    const kept = series.map((item, index) => ({ item, index })).filter(({ index }) => !hidden.has(index));
    const byIndex = new Map(kept.map(({ item, index }) => [index, item]));
    const order = override.gridOrder[gridIndex] ?? [];
    const used = new Set<number>();
    const next: any[] = [];
    for (const index of order) {
      if (!byIndex.has(index) || used.has(index)) continue;
      used.add(index);
      next.push(byIndex.get(index));
    }
    for (const { item, index } of kept) {
      if (!used.has(index)) next.push(item);
    }
    return { ...grid, series: next };
  });
  return { ...props, grids: nextGrids };
}

/** 应用表格列覆盖：先滤隐藏，再按顺序重排 */
export function applyTableOverride(props: Record<string, any>, override?: TableColumnOverride): Record<string, any> {
  const columns = safeArray(props?.columns);
  if (!override || !columns.length) return props;
  const hidden = new Set(override.hidden);
  const fixed = override.fixed ?? {};
  const kept = columns
    .map((column, index) => {
      if (hidden.has(index)) return null;
      const side = fixed[String(index)];
      if (side === undefined) return { column, index };
      // '' 表示访客显式取消了固定：删掉字段，而不是留一个空值
      if (side === '') {
        const next = { ...column };
        delete next.fixed;
        return { column: next, index };
      }
      return { column: { ...column, fixed: side }, index };
    })
    .filter((item): item is { column: any; index: number } => item !== null);
  // reorder 的下标是原始下标：先把 kept 映射回原始下标再重排
  const order = override.order.length ? override.order : kept.map(({ index }) => index);
  const byIndex = new Map(kept.map(({ column, index }) => [index, column]));
  const used = new Set<number>();
  const next: any[] = [];
  for (const index of order) {
    if (!byIndex.has(index) || used.has(index)) continue;
    used.add(index);
    next.push(byIndex.get(index));
  }
  for (const { column, index } of kept) {
    if (!used.has(index)) next.push(column);
  }
  return { ...props, columns: next };
}

export interface OrderRow {
  index: number;
  name: string;
  field: string;
  typeLabel: string;
  visible: boolean;
}

/** 图表系列的展示模型：一个图表一节 */
export interface ChartSection {
  gridIndex: number;
  title: string;
  rows: OrderRow[];
}

const SERIES_TYPE_LABEL: Record<string, string> = { line: '折线', bar: '柱状', column: '条形', pie: '饼图' };

export function chartSections(props: Record<string, any>, override?: ChartSeriesOverride): ChartSection[] {
  const grids = safeArray(props?.grids);
  return grids.map((grid, gridIndex) => {
    const hidden = new Set(override?.hidden[gridIndex] ?? []);
    const series = safeArray(grid?.series);
    const ordered = reorderByIndex(
      series.map((item, index) => ({ item, index })),
      override?.gridOrder[gridIndex],
    );
    return {
      gridIndex,
      title: String(grid?.title || `图表 ${gridIndex + 1}`),
      rows: ordered.map(({ item, index }) => ({
        index,
        name: String(item?.name || `系列 ${index + 1}`),
        field: String(item?.field || ''),
        typeLabel: SERIES_TYPE_LABEL[String(item?.type || '')] || String(item?.type || ''),
        visible: !hidden.has(index),
      })),
    };
  });
}

export function tableOrderRows(props: Record<string, any>, override?: TableColumnOverride): OrderRow[] {
  const columns = safeArray(props?.columns);
  const hidden = new Set(override?.hidden ?? []);
  const rows = columns.map((column, index) => ({
    index,
    name: String(column?.title || column?.field || `列 ${index + 1}`),
    field: String(column?.field || ''),
    typeLabel: String(column?.type || ''),
    visible: !hidden.has(index),
  }));
  const ordered = reorderByIndex(
    rows.map((row) => ({ row, index: row.index })),
    override?.order,
  );
  return ordered.map(({ row }) => row);
}

/** 以下 setter 都返回**新对象**：直接改快照会让 watch 认不出变化 */
export function setChartOrder(
  override: ChartSeriesOverride | undefined,
  gridIndex: number,
  order: number[],
): ChartSeriesOverride {
  const base: ChartSeriesOverride = override ?? { gridOrder: [], hidden: [] };
  const gridOrder = base.gridOrder.map((item) => [...item]);
  while (gridOrder.length <= gridIndex) gridOrder.push([]);
  gridOrder[gridIndex] = order;
  return { gridOrder, hidden: base.hidden.map((item) => [...item]), ...chartGroupOrderOf(base) };
}

export function setChartHidden(
  override: ChartSeriesOverride | undefined,
  gridIndex: number,
  hidden: number[],
): ChartSeriesOverride {
  const base: ChartSeriesOverride = override ?? { gridOrder: [], hidden: [] };
  const nextHidden = base.hidden.map((item) => [...item]);
  while (nextHidden.length <= gridIndex) nextHidden.push([]);
  nextHidden[gridIndex] = hidden;
  return {
    gridOrder: base.gridOrder.map((item) => [...item]),
    hidden: nextHidden,
    ...chartGroupOrderOf(base),
  };
}

/** 系列的排序 / 显隐必须保住图表之间的顺序，否则拖完系列分组顺序就丢了 */
const chartGroupOrderOf = (base: ChartSeriesOverride): Pick<ChartSeriesOverride, 'chartGroupOrder'> =>
  base.chartGroupOrder ? { chartGroupOrder: [...base.chartGroupOrder] } : {};

export function setTableOrder(override: TableColumnOverride | undefined, order: number[]): TableColumnOverride {
  return { order, hidden: [...(override?.hidden ?? [])] };
}

export function setTableHidden(override: TableColumnOverride | undefined, hidden: number[]): TableColumnOverride {
  return { order: [...(override?.order ?? [])], hidden, ...(override?.fixed ? { fixed: { ...override.fixed } } : {}) };
}

/** 设置列固定：传 '' 表示取消固定 */
export function setTableFixed(
  override: TableColumnOverride | undefined,
  index: number,
  side: 'left' | 'right' | '',
): TableColumnOverride {
  const fixed = { ...(override?.fixed ?? {}), [String(index)]: side };
  return {
    order: [...(override?.order ?? [])],
    hidden: [...(override?.hidden ?? [])],
    fixed,
  };
}

/** 图表之间的顺序（访客本机）；传空数组表示恢复页面原始顺序 */
export function setChartGroupOrder(override: ChartSeriesOverride | undefined, order: number[]): ChartSeriesOverride {
  const base: ChartSeriesOverride = override ?? { gridOrder: [], hidden: [] };
  return {
    gridOrder: base.gridOrder.map((item) => [...item]),
    hidden: base.hidden.map((item) => [...item]),
    ...(order.length ? { chartGroupOrder: [...order] } : {}),
  };
}

/**
 * 面板给出的 from / to 是**原始下标**，而重排要按**当前展示位置**挪。
 * 直接拿原始下标当位置时，第一次拖动碰巧正确，之后的每次都会挪错行。
 */
export function moveByOriginalIndex(order: number[], from: number, to: number): number[] {
  const fromPosition = order.indexOf(from);
  const toPosition = order.indexOf(to);
  if (fromPosition < 0 || toPosition < 0 || fromPosition === toPosition) return order;
  const next = [...order];
  const [moved] = next.splice(fromPosition, 1);
  next.splice(toPosition, 0, moved);
  return next;
}

/** 是否存在任何「组件内部」覆盖（列 / 系列 / 通用列表）；判断「有没有调整」的唯一口径 */
export function hasPropOverrides(overrides: PropOverrides | undefined): boolean {
  if (!overrides) return false;
  if (Object.keys(overrides.chart ?? {}).length) return true;
  if (Object.keys(overrides.table ?? {}).length) return true;
  return Object.keys(overrides.lists ?? {}).length > 0;
}
