/**
 * 「组件内部有序列表」的统一描述。
 *
 * 规则：**凡是组件 config.props 里带顺序语义的数组**，都应该能在画布浮动条里拖动排序，
 * 而不是只有图表系列和表格列有。这里用注册表把「组件类型 → 有哪些列表」集中声明，
 * 编辑器与渲染器共用同一份，避免每加一个组件就改一遍 Tool/Dock。
 *
 * 两条约定：
 * 1. `key` 稳定（用于存访客覆盖与展示覆盖），改名等于丢弃存量覆盖；
 * 2. `prop` 是 `config.props` 上的字段名，`kind: 'sectioned'` 的列表（图表分组）另走 sections。
 */

/** 与 `@free-code/ui` 的 OrderRow 结构一致；types 是叶子包，不反向依赖 ui */
export interface OrderableRow {
  index: number;
  name: string;
  field: string;
  typeLabel: string;
  visible: boolean;
  explicitVisible: boolean;
  color: string;
  fixed: string;
}

export interface OrderableSection {
  gridIndex: number;
  title: string;
  rows: OrderableRow[];
}

/** 一行从哪来、叫什么、要不要显示字段/类型小标签 */
export interface OrderableListDef {
  /** 稳定标识；存访客覆盖用，不要随文案改 */
  key: string;
  /** 面板标题，如「数据项排序」 */
  label: string;
  /** config.props 上的数组字段 */
  prop: string;
  /** 行名称 */
  name: (item: any, index: number) => string;
  /** 字段小标签（访客看不懂内部字段，他那边会整体关掉） */
  field?: (item: any) => string;
  /** 类型小标签，如「折线」 */
  typeLabel?: (item: any) => string;
  /** 是否支持「隐藏某一项」（读 `item.visible === false` 作为静态显隐） */
  toggleHidden?: boolean;
  /** 是否支持固定在左/右（表格列） */
  fixed?: boolean;
  /** 少于这么多项就没必要给入口（单项目没有顺序可言） */
  minItems?: number;
}

const textOf = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

/** 只保留对象项：页面数据可能被手改成标量 */
export const safeList = (value: unknown): any[] =>
  Array.isArray(value) ? value.filter((item) => item && typeof item === 'object') : [];

/** 列表是否值得给排序入口 */
export function isListOrderable(def: OrderableListDef, props: Record<string, any> | null | undefined): boolean {
  if (!props) return false;
  const items = safeList(props[def.prop]);
  return items.length >= (def.minItems ?? 2);
}

/** 扁平列表 → 面板行；`override` 是访客的下标覆盖（编辑器不传） */
export function listRows(
  def: OrderableListDef,
  props: Record<string, any> | null | undefined,
  override?: { order?: number[]; hidden?: number[]; fixed?: Record<string, string> },
): OrderableRow[] {
  const items = safeList(props?.[def.prop]);
  const hidden = new Set(override?.hidden ?? []);
  const fixedOverride = override?.fixed ?? {};
  /** 覆盖优先于项自带值：'' 是有效覆盖（显式取消固定），用 hasOwnProperty 判存在 */
  const readFixed = (item: any, index: number): string =>
    Object.prototype.hasOwnProperty.call(fixedOverride, String(index))
      ? textOf(fixedOverride[String(index)])
      : textOf(item?.fixed);
  const rows: OrderableRow[] = items.map((item, index) => ({
    index,
    name: def.name(item, index) || `第 ${index + 1} 项`,
    field: def.field?.(item) ?? '',
    // 兜底截断：类型名再长也不该把标签撑宽（面板里靠 ellipsis + nowrap 收口）
    typeLabel: (def.typeLabel?.(item) ?? '').slice(0, 12),
    visible: !hidden.has(index) && item?.visible !== false,
    explicitVisible: typeof item?.visible === 'boolean',
    color: '',
    fixed: def.fixed ? readFixed(item, index) : '',
  }));
  const order = override?.order;
  if (!order?.length) return rows;
  const byIndex = new Map(rows.map((row) => [row.index, row]));
  const used = new Set<number>();
  const ordered: OrderableRow[] = [];
  for (const index of order) {
    const row = byIndex.get(index);
    if (!row || used.has(index)) continue;
    used.add(index);
    ordered.push(row);
  }
  rows.forEach((row) => {
    if (!used.has(row.index)) ordered.push(row);
  });
  return ordered;
}

/** 按顺序重排原数组（返回新数组；越界/重复下标忽略，未出现的补末尾） */
export function reorderList<T>(items: T[], order: number[] | undefined): T[] {
  if (!order?.length) return items;
  const used = new Set<number>();
  const next: T[] = [];
  for (const index of order) {
    if (!Number.isInteger(index) || index < 0 || index >= items.length || used.has(index)) continue;
    used.add(index);
    next.push(items[index]);
  }
  items.forEach((item, index) => {
    if (!used.has(index)) next.push(item);
  });
  return next;
}

/** 外部覆盖（下标）→ 键格式；用于渲染时翻译访客的旧格式快照 */
export function listKeysOf(def: OrderableListDef, props: Record<string, any> | null | undefined): string[] {
  const items = safeList(props?.[def.prop]);
  const seen = new Map<string, number>();
  return items.map((item, index) => {
    const base = def.field?.(item) || def.name(item, index) || `#${index}`;
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return count === 0 ? base : `${base}#${count}`;
  });
}

/**
 * 组件类型 → 它有哪些内部有序列表。
 *
 * 新增组件时在这里加一条即可同时获得：画布浮动条入口、右栏拖拽（若用 RowsEditor）、
 * 渲染器访客排序；不需要改 Tool / Dock。
 */
export const ORDERABLE_LISTS: Record<string, OrderableListDef[]> = {
  TablePro: [
    {
      key: 'table',
      label: '表格列排序',
      prop: 'columns',
      name: (column, index) => textOf(column?.title) || textOf(column?.field) || `列 ${index + 1}`,
      field: (column) => textOf(column?.field),
      typeLabel: (column) => textOf(column?.type),
      toggleHidden: true,
      fixed: true,
    },
  ],
  DataCard: [
    {
      key: 'dataCardItems',
      label: '数据项排序',
      prop: 'dataList',
      name: (item, index) => textOf(item?.label) || `数据项 ${index + 1}`,
      toggleHidden: true,
    },
  ],
  Descriptions: [
    {
      key: 'descriptionsItems',
      label: '描述条目排序',
      prop: 'items',
      name: (item, index) => textOf(item?.label) || `条目 ${index + 1}`,
      field: (item) => textOf(item?.field),
      toggleHidden: true,
    },
  ],
  Steps: [
    {
      key: 'stepsItems',
      label: '步骤排序',
      prop: 'items',
      name: (item, index) => textOf(item?.label) || `步骤 ${index + 1}`,
      field: (item) => textOf(item?.field),
      toggleHidden: true,
    },
  ],
  List: [
    {
      key: 'listItems',
      label: '列表项排序',
      prop: 'items',
      name: (item, index) => textOf(item?.label) || `列表项 ${index + 1}`,
      field: (item) => textOf(item?.field),
      toggleHidden: true,
    },
  ],
};

/** 某组件类型可排序的列表（已按「项数够不够」过滤） */
export function orderableListsOf(
  type: string | undefined | null,
  props: Record<string, any> | null | undefined,
): OrderableListDef[] {
  const defs = type ? (ORDERABLE_LISTS[type] ?? []) : [];
  return defs.filter((def) => isListOrderable(def, props));
}

export function findOrderableList(type: string | undefined | null, key: string): OrderableListDef | undefined {
  return (type ? ORDERABLE_LISTS[type] : undefined)?.find((def) => def.key === key);
}

/** 图表分组（多节）转成 OrderSection：图表是三节，每节自己的系列列表 */
export function gridSections(props: Record<string, any> | null | undefined): OrderableSection[] {
  const grids = safeList(props?.grids);
  return grids.map((grid, gridIndex) => {
    const series = safeList(grid?.series);
    return {
      gridIndex,
      title: textOf(grid?.title) || `图表 ${gridIndex + 1}`,
      rows: series.map((item, index) => ({
        index,
        name: textOf(item?.name) || `系列 ${index + 1}`,
        field: textOf(item?.field),
        typeLabel: textOf(item?.type),
        visible: item?.visible !== false,
        explicitVisible: typeof item?.visible === 'boolean',
        color: textOf(item?.color),
        fixed: '',
      })),
    };
  });
}

/**
 * 按键应用「顺序 + 隐藏」到任意有序数组（渲染期用）。
 *
 * 与 `listRows` 的区别：这里返回**元素本身**，用于真正渲染；隐藏项直接滤掉。
 */
export function applyListView<T extends Record<string, any>>(
  items: T[],
  view: { order?: string[]; hidden?: string[] } | undefined,
  keys: string[],
): T[] {
  if (!view) return items;
  const hidden = new Set(view.hidden ?? []);
  const kept = items.filter((_item, index) => !hidden.has(keys[index]));
  const keptKeys = keys.filter((key) => !hidden.has(key));
  if (!view.order?.length) return kept;
  const byKey = new Map(keptKeys.map((key, index) => [key, kept[index]]));
  const used = new Set<string>();
  const ordered: T[] = [];
  for (const key of view.order) {
    if (!byKey.has(key) || used.has(key)) continue;
    used.add(key);
    ordered.push(byKey.get(key)!);
  }
  keptKeys.forEach((key, index) => {
    if (!used.has(key)) ordered.push(kept[index]);
  });
  return ordered;
}
