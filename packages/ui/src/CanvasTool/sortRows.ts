/**
 * 排序面板的展示模型：把 ChartPro 的系列 / TablePro 的列摊成「分组 + 行」。
 *
 * editor（静态数据）与 renderer（访客本机覆盖）共用同一份实现：
 * - 不传 `order` / `hidden` 时按静态数据原序、`item.visible !== false` 判显隐（editor）；
 * - 传了就是访客覆盖语义（renderer），`hidden` 里的原始下标优先隐藏。
 *
 * 不 import `@/api` 与任何组件：这是纯数据换算，要能直接单测。
 */

const SERIES_TYPE_LABEL: Record<string, string> = {
  line: '折线',
  bar: '柱状',
  column: '条形',
  pie: '饼图',
  scatter: '散点',
  area: '面积',
};

const COLUMN_TYPE_LABEL: Record<string, string> = {
  seq: '序号',
  checkbox: '多选',
  radio: '单选',
  expand: '展开',
  html: 'HTML',
};

export interface OrderRow {
  /** 在原数组里的下标（排序 / 显隐都以它为基准） */
  index: number;
  name: string;
  field: string;
  typeLabel: string;
  /** 当前是否显示 */
  visible: boolean;
  /** 静态显隐是否被显式设置过（三态里的 true/false；用于提示「优先于接口配置字段」） */
  explicitVisible: boolean;
  /** 自定义颜色（无则空串） */
  color: string;
  /** 固定列位置（表格列；图表系列为空） */
  fixed: string;
}

export interface OrderSection {
  gridIndex: number;
  title: string;
  rows: OrderRow[];
}

export interface OrderOverride {
  /** 每节（图表）的顺序，元素是原始下标 */
  order?: number[][];
  /** 每节被隐藏的原始下标 */
  hidden?: number[][];
}

export interface FlatOverride {
  /** 原始下标顺序 */
  order?: number[];
  /** 被隐藏的原始下标 */
  hidden?: number[];
  /**
   * 按原始下标覆盖固定位置。
   *
   * 渲染端的固定只落在访客本机，不回写页面数据，所以没法读列自身的 `fixed`；
   * 空串表示**显式取消固定**（与「从未设置」不是一回事，必须优先于列自带值）。
   */
  fixed?: Record<string, string>;
}

const toText = (value: unknown): string => (typeof value === 'string' ? value : value == null ? '' : String(value));

/** 只保留对象项：页面数据可能被手改成标量 */
const safeArray = (value: unknown): any[] =>
  Array.isArray(value) ? value.filter((item) => item && typeof item === 'object') : [];

/**
 * 按原始下标重排。
 *
 * 越界 / 重复下标忽略，未被提到的项按原始相对顺序补在后面 ——
 * 这样页面数据增删后，残留的旧覆盖最差只是部分失效，不会把顺序整个打乱。
 */
export function reorderByIndex<T>(list: T[], order?: number[]): T[] {
  if (!order?.length) return list;
  const used = new Set<number>();
  const result: T[] = [];
  for (const index of order) {
    if (!Number.isInteger(index) || index < 0 || index >= list.length || used.has(index)) continue;
    used.add(index);
    result.push(list[index]);
  }
  for (let index = 0; index < list.length; index += 1) {
    if (!used.has(index)) result.push(list[index]);
  }
  return result;
}

/** 带原始下标重排：行需要保住 index，不能先映射成值再排 */
function reorderRows(rows: OrderRow[], order?: number[]): OrderRow[] {
  if (!order?.length) return rows;
  const byIndex = new Map(rows.map((row) => [row.index, row]));
  const used = new Set<number>();
  const result: OrderRow[] = [];
  for (const index of order) {
    const row = byIndex.get(index);
    if (!row || used.has(index)) continue;
    used.add(index);
    result.push(row);
  }
  for (const row of rows) {
    if (!used.has(row.index)) result.push(row);
  }
  return result;
}

/** 图表系列：每个图表一节 */
export function chartOrderSections(
  grids: unknown,
  override: OrderOverride & { sectionOrder?: number[] } = {},
): OrderSection[] {
  if (!Array.isArray(grids)) return [];
  const sections = grids.flatMap((grid, gridIndex) => {
    if (!grid || typeof grid !== 'object') return [];
    const series = safeArray(grid.series);
    const hidden = new Set(override.hidden?.[gridIndex] ?? []);
    const rows: OrderRow[] = series.map((item, index) => {
      const type = toText(item?.type);
      return {
        index,
        name: toText(item?.name) || `系列 ${index + 1}`,
        field: toText(item?.field),
        typeLabel: SERIES_TYPE_LABEL[type] || type || '柱状',
        visible: !hidden.has(index) && item?.visible !== false,
        explicitVisible: typeof item?.visible === 'boolean',
        color: toText(item?.color),
        fixed: '',
      };
    });
    return [
      {
        gridIndex,
        title: toText(grid.title) || `图表 ${gridIndex + 1}`,
        rows: reorderRows(rows, override.order?.[gridIndex]),
      },
    ];
  });
  // 分组顺序：`sectionOrder` 是原始下标；越界/重复忽略，未出现的按原序补在末尾
  if (!override.sectionOrder?.length) return sections;
  const used = new Set<number>();
  const ordered: OrderSection[] = [];
  for (const index of override.sectionOrder) {
    const hit = sections.find((section) => section.gridIndex === index);
    if (!hit || used.has(index)) continue;
    used.add(index);
    ordered.push(hit);
  }
  sections.forEach((section) => {
    if (!used.has(section.gridIndex)) ordered.push(section);
  });
  return ordered;
}

/** 表格列：扁平一列 */
export function columnOrderRows(columns: unknown, override: FlatOverride = {}): OrderRow[] {
  if (!Array.isArray(columns)) return [];
  const hidden = new Set(override.hidden ?? []);
  const fixedOverride = override.fixed ?? {};
  /** 覆盖优先于列自带值：'' 也是有效覆盖（显式取消固定），所以用 hasOwnProperty 判存在 */
  const readFixed = (index: number, column: any): string =>
    Object.prototype.hasOwnProperty.call(fixedOverride, String(index))
      ? toText(fixedOverride[String(index)])
      : toText(column.fixed);
  const rows = columns.flatMap((column, index) => {
    if (!column || typeof column !== 'object') return [];
    const type = toText(column.type);
    const field = toText(column.field);
    return [
      {
        index,
        name: toText(column.title) || field || COLUMN_TYPE_LABEL[type] || `列 ${index + 1}`,
        field,
        typeLabel: COLUMN_TYPE_LABEL[type] || '',
        visible: !hidden.has(index) && column.visible !== false,
        explicitVisible: typeof column.visible === 'boolean',
        color: '',
        fixed: readFixed(index, column),
      },
    ];
  });
  return reorderRows(rows, override.order);
}

/* ───────────── 入口条件判定 ───────────── */

/** 任一图表含 ≥2 个系列才值得给排序入口（单系列没有顺序可言） */
export function hasSortableSeries(grids: unknown): boolean {
  return safeArray(grids).some((grid) => safeArray(grid?.series).length >= 2);
}

/** 表格列 ≥2 才值得给排序入口 */
export function hasSortableColumns(columns: unknown): boolean {
  return safeArray(columns).length >= 2;
}

/**
 * 结构脚本是否接管了数据。
 *
 * ⚠️ `resolveConfig` 在脚本启用时会用脚本产出**覆盖** `config.props.grids / columns`，
 * 此时改配置里的顺序不会反映到画布，必须提示并禁用，而不是让人白拖。
 */
export function isStructureScriptLocked(props: unknown, scriptKey: string, enabledKey: string): boolean {
  const source = (props ?? {}) as Record<string, unknown>;
  const script = toText(source[scriptKey]).trim();
  if (!script) return false;
  return source[enabledKey] !== false;
}

/* ───────────── 移动（拖拽 / 上下按钮共用） ───────────── */

/** 原地把 from 挪到 to；越界 / 同位置返回 false（调用方据此跳过写入与历史快照） */
export function moveIndexInPlace(list: number[], from: number, to: number): boolean {
  if (!Number.isInteger(from) || !Number.isInteger(to)) return false;
  if (from === to) return false;
  if (from < 0 || to < 0 || from >= list.length || to >= list.length) return false;
  const [moved] = list.splice(from, 1);
  list.splice(to, 0, moved);
  return true;
}

/** 返回挪动后的新数组（访客覆盖用：不能就地改快照，否则 watch 认不出变化） */
export function moveIndex(list: number[], from: number, to: number): number[] {
  const next = [...list];
  moveIndexInPlace(next, from, to);
  return next;
}
