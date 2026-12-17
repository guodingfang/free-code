import { pickBoundRows } from '../shared/recordRows';
import { readField } from '../../Scene/shared/fieldAccess';

export interface AutoScrollRow {
  key: string;
  index: number;
  rank: number;
  label: string;
  value: any;
  valueText: string;
  percent: number;
  item: any;
}

export interface ResolveAutoScrollRowsOptions {
  bound: boolean;
  apiData?: any;
  dataField?: string;
  items?: unknown;
  nameField?: string;
  valueField?: string;
  percentField?: string;
  total?: unknown;
  valueSuffix?: string;
}

const objectItems = (list: unknown): any[] =>
  Array.isArray(list) ? list.filter((item: any) => item && typeof item === 'object') : [];

export function toFiniteNumber(value: unknown): number | undefined {
  if (value === null || value === undefined || value === '') return undefined;
  const numeric = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(numeric) ? numeric : undefined;
}

export function clampPercent(value: unknown): number {
  const numeric = toFiniteNumber(value);
  if (numeric === undefined) return 0;
  return Math.min(100, Math.max(0, numeric));
}

/**
 * 排名列表行：接口数据按字段映射，静态条目用 name / value / percent；
 * 占比条优先取占比字段，否则用 数值 / 合计 计算。
 */
export function resolveAutoScrollRows(options: ResolveAutoScrollRowsOptions): AutoScrollRow[] {
  const { bound, apiData, dataField, items, nameField, valueField, percentField, total, valueSuffix } = options;
  const records = bound
    ? pickBoundRows(true, apiData, dataField)
    : objectItems(items).filter((item: any) => item.visible !== false);
  const totalValue = toFiniteNumber(total);
  const suffix = valueSuffix === undefined || valueSuffix === null ? '' : String(valueSuffix);
  const nameKey = String(nameField || '').trim();
  const valueKey = String(valueField || '').trim();
  const percentKey = String(percentField || '').trim();

  return records.map((record: any, index: number) => {
    const rawName = bound ? (nameKey ? readField(record, nameKey) : record?.name) : record?.name;
    const rawValue = bound ? (valueKey ? readField(record, valueKey) : record?.value) : record?.value;
    const label = rawName === undefined || rawName === null ? '' : String(rawName);
    const hasValue = rawValue !== undefined && rawValue !== null && rawValue !== '';
    const valueText = hasValue ? `${String(rawValue)}${suffix}` : '--';
    const numericValue = toFiniteNumber(rawValue);

    const directPercent = bound ? (percentKey ? readField(record, percentKey) : undefined) : record?.percent;
    const directNumeric = toFiniteNumber(directPercent);
    let percent = 0;
    if (directNumeric !== undefined) {
      percent = clampPercent(directNumeric);
    } else if (numericValue !== undefined && totalValue !== undefined && totalValue > 0) {
      percent = clampPercent((numericValue / totalValue) * 100);
    }

    return {
      key: String(index),
      index,
      rank: index + 1,
      label,
      value: rawValue,
      valueText,
      percent,
      item: record,
    };
  });
}

/** 逐行步进：到达末尾时按 loop 回到开头或停在末尾 */
export function advanceAutoScrollIndex(current: number, maxStart: number, loop: boolean): number {
  return moveAutoScrollIndex(current, maxStart, 1, loop);
}

/** 按方向移动窗口位置（滚轮 / 步进）；非循环模式在两端夹紧 */
export function moveAutoScrollIndex(current: number, maxStart: number, delta: number, loop: boolean): number {
  const safeMax = Math.max(0, Math.floor(Number(maxStart) || 0));
  const safeCurrent = Math.min(safeMax, Math.max(0, Math.floor(Number(current) || 0)));
  if (safeMax <= 0) return 0;
  const raw = safeCurrent + Math.trunc(Number(delta) || 0);
  if (loop) {
    const span = safeMax + 1;
    return ((raw % span) + span) % span;
  }
  return Math.min(safeMax, Math.max(0, raw));
}

/** 连续滚动时一份完整内容的长度（含每项末尾的间距，保证无缝衔接） */
export function contentLengthFor(rowsCount: number, itemSize: number, gap: number): number {
  const count = Math.max(0, Math.floor(Number(rowsCount) || 0));
  const size = Math.max(0, Number(itemSize) || 0);
  const spacing = Math.max(0, Number(gap) || 0);
  return count * (size + spacing);
}

/** 可视区主方向尺寸：visibleCount 项 + 中间 (visibleCount - 1) 个间距 */
export function viewportExtentFor(visibleCount: number, itemSize: number, gap: number): number {
  const count = Math.max(1, Math.floor(Number(visibleCount) || 0));
  const size = Math.max(0, Number(itemSize) || 0);
  const spacing = Math.max(0, Number(gap) || 0);
  return count * size + Math.max(0, count - 1) * spacing;
}

export interface AutoScrollRankAccent {
  /** 名称与占比条的主题色变量 */
  colorVar: string;
  /** 序号压在图标底图上时的前景色变量 */
  foregroundVar: string;
  /** 前三名序号图标在 props 里的字段名 */
  iconKey: 'top1Icon' | 'top2Icon' | 'top3Icon';
}

const RANK_ACCENTS: AutoScrollRankAccent[] = [
  { colorVar: 'var(--danger-color)', foregroundVar: 'var(--danger-color-foreground)', iconKey: 'top1Icon' },
  { colorVar: 'var(--warning-color)', foregroundVar: 'var(--warning-color-foreground)', iconKey: 'top2Icon' },
  { colorVar: 'var(--success-color)', foregroundVar: 'var(--success-color-foreground)', iconKey: 'top3Icon' },
];

/** 前三名高亮：前 3 行用红/橙/绿；未开启或后续名次返回 null */
export function resolveRankAccent(index: number, enabled: boolean): AutoScrollRankAccent | null {
  if (!enabled) return null;
  return RANK_ACCENTS[Math.floor(Number(index))] ?? null;
}
