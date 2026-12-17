export type MatrixRowType = 'value' | 'icon' | 'rotate';

export interface MatrixScaleStop {
  value: [number, number];
  color?: string;
  fontColor?: string;
}

export interface MatrixIconOption {
  value: string | number;
  icon?: string;
  title?: string;
  width?: number;
  height?: number;
}

export interface MatrixRowDef {
  field: string;
  label?: string;
  unit?: string;
  type?: MatrixRowType;
  scale?: MatrixScaleStop[];
  icons?: MatrixIconOption[];
  fallback?: MatrixIconOption;
  icon?: string;
  rotateOffset?: number;
  iconSize?: number;
  mask?: boolean;
  backgroundColor?: string;
  color?: string;
}

export interface MatrixColumn {
  key: number;
  group: string;
  label: string;
  record: any;
}

export interface MatrixGroup {
  label: string;
  count: number;
}

/** rowsJson 配置：非法 / 非数组 / 缺 field 的行直接丢掉，坏配置不应把整块矩阵拖垮 */
export function parseMatrixRows(raw: unknown): MatrixRowDef[] {
  let value = raw;
  if (typeof raw === 'string') {
    const text = raw.trim();
    if (!text) return [];
    try {
      value = JSON.parse(text);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is MatrixRowDef =>
      !!item && typeof item === 'object' && String((item as MatrixRowDef).field ?? '').trim() !== '',
  );
}

/** 表头第一行：连续相同的分组标签合并成一组 */
export function buildMatrixGroups(labels: string[]): MatrixGroup[] {
  const groups: MatrixGroup[] = [];
  labels.forEach((label) => {
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.count += 1;
    else groups.push({ label, count: 1 });
  });
  return groups;
}

/** 数值格子的区间配色；没有命中 / 非数值时保留行级底色 */
export function resolveScaleCellStyle(row: MatrixRowDef, rawValue: unknown): Record<string, string> {
  const style: Record<string, string> = {};
  if (row.backgroundColor) style.backgroundColor = row.backgroundColor;
  if (row.color) style.color = row.color;
  if ((row.type || 'value') !== 'value' || !Array.isArray(row.scale)) return style;

  const numeric = Number(rawValue);
  if (!Number.isFinite(numeric)) return style;
  const hit = row.scale.find(
    (stop) => Array.isArray(stop?.value) && numeric >= Number(stop.value[0]) && numeric < Number(stop.value[1]),
  );
  if (!hit) return style;
  if (hit.color) style.backgroundColor = hit.color;
  if (hit.fontColor) style.color = hit.fontColor;
  return style;
}

/** 图标单元格：未命中时仅空值回落 fallback（与原天气组件 `WTYPE[i ?? 99]` 的口径一致） */
export function resolveMatrixIcon(
  row: MatrixRowDef,
  rawValue: unknown,
): { icon: string; title: string; width: number; height: number } | null {
  const options = Array.isArray(row.icons) ? row.icons : [];
  const hit = options.find((option) => String(option.value) === String(rawValue));
  const fallback = rawValue === undefined || rawValue === null || rawValue === '' ? row.fallback : undefined;
  const picked = hit ?? fallback;
  if (!picked || !String(picked.icon ?? '').trim()) return null;
  return {
    icon: String(picked.icon),
    title: String(picked.title ?? ''),
    width: Number(picked.width) > 0 ? Number(picked.width) : 30,
    height: Number(picked.height) > 0 ? Number(picked.height) : 30,
  };
}

/** 风向图标旋转角：数值 + 偏移（原页为 +180 度） */
export function resolveRotateAngle(row: MatrixRowDef, rawValue: unknown): number {
  const offset = Number(row.rotateOffset);
  const numeric = Number(rawValue);
  const base = Number.isFinite(numeric) ? numeric : 0;
  return base + (Number.isFinite(offset) ? offset : 0);
}
