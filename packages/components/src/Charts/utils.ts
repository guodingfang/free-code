/** 解析 config.props.data，兼容 JSON 字符串和原始数组 */
export function parseData(raw: any): any[] {
  if (!raw) return [];
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw);
    } catch {
      return [];
    }
  }
  return raw;
}

/** 解析坐标轴数据，兼容逗号字符串和数组 */
export function parseAxis(raw: any): any[] {
  if (!raw) return [];
  if (typeof raw === 'string')
    return raw
      .split(',')
      .map((segment) => segment.trim())
      .filter(Boolean);
  return raw;
}

/**
 * 只保留对象项：这些数组可能来自用户写的结构脚本，null / 标量项不该让渲染链抛错
 */
const objectItems = (list: unknown): any[] =>
  Array.isArray(list) ? list.filter((item: any) => item && typeof item === 'object') : [];

/** 数值列兜底：缺值或非数字（'abc' / ''）都落成 0，否则 ECharts 会拿到 NaN 画出断点 */
const toNumber = (value: unknown): number => {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
};

/**
 * 「结构保留，API 填数」：只给配置了 field 的系列按数据行填 data，无 field 的系列保留静态数据；
 * 数据未就绪时映射系列为空数组。ChartPro 与 Pie/Line/Column/Bar 共用。
 */
export function fillSeriesFromRows(series: unknown, rows: unknown): any[] {
  const list = Array.isArray(rows) ? rows : undefined;
  return objectItems(series).map((item: any) =>
    item.field ? { ...item, data: list ? list.map((row: any) => toNumber(row?.[item.field])) : [] } : item,
  );
}

/** 类目轴取数：配置了字段且拿到数据行时，用行字段生成轴值；否则返回 undefined，调用方沿用静态轴 */
export function pickAxisFromRows(rows: unknown, field: string): any[] | undefined {
  if (!Array.isArray(rows) || !field) return undefined;
  return rows.map((row: any) => row?.[field]).filter((value: any) => value !== undefined && value !== null);
}

/**
 * 饼图数据映射：行 → { name, value }。未配置字段时回退行的 name / value，
 * 这样接口返回本身就是 [{ name, value }] 的存量页面行为不变。
 */
export function mapPieRows(rows: unknown, nameField: string, valueField: string): any[] | undefined {
  if (!Array.isArray(rows)) return undefined;
  return objectItems(rows).map((row: any) => {
    const name = nameField ? row[nameField] : row.name;
    const rawValue = valueField ? row[valueField] : row.value;
    return { name: name ?? '', value: toNumber(rawValue) };
  });
}

/**
 * 迷你图表数值映射：行 → number[]。行本身是数字时直接取值（接口直接返回 [1,2,3]）；
 * 是对象时按 valueField 取，留空回退行的 value 字段。
 */
export function mapTinyValues(rows: unknown, valueField: string): number[] | undefined {
  if (!Array.isArray(rows)) return undefined;
  return rows.map((row: any) => {
    if (row && typeof row === 'object') return toNumber(valueField ? row[valueField] : row.value);
    return toNumber(row);
  });
}

/**
 * 绑定数据源时的加载 / 错误态；未绑定返回 null。
 * 图表覆盖层与 ChartPro 共用同一口径，避免各处自己读 config.props.loading。
 */
export function resolveApiOverlay(config: any): { loading: boolean; error: any } | null {
  if (!config?.api?.apiId) return null;
  return { loading: !!config?.props?.loading, error: config?.props?.error ?? null };
}
