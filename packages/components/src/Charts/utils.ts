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

/**
 * 图表动画参数：只在面板显式配置后才覆盖 ECharts 默认值（默认 1000ms / cubicOut），
 * 未配置的图表保持原生行为，避免存量页面被改时长。
 */
export function resolveAnimationProps(configProps: any): {
  animation?: boolean;
  animationDuration?: number;
  animationEasing?: 'cubicOut';
} {
  const result: { animation?: boolean; animationDuration?: number; animationEasing?: 'cubicOut' } = {};
  if (configProps?.animation === false) result.animation = false;
  // 面板清空时是空串，Number('') === 0 会被误判成「零时长」，这里按未配置处理
  const rawDuration = configProps?.animationDuration;
  const duration = rawDuration === '' || rawDuration == null ? NaN : Number(rawDuration);
  if (Number.isFinite(duration) && duration >= 0) {
    result.animationDuration = duration;
    result.animationEasing = 'cubicOut';
  }
  return result;
}

/** 系列颜色是数据不是皮肤：映射到 ECharts 认的 itemStyle / lineStyle，并剥掉 field */
export function applySeriesColor(item: any): any {
  if (!item || typeof item !== 'object') return item;
  const rest = { ...item };
  const color = rest.color;
  delete rest.color;
  delete rest.field;
  if (!color) return rest;
  return {
    ...rest,
    itemStyle: { ...(rest.itemStyle || {}), color },
    lineStyle: { ...(rest.lineStyle || {}), color },
  };
}

/** 系列/扇区错峰：只有显式开启才按序号递增延迟，默认不改变原生同时入场 */
export function resolveSeriesDelay(stagger: boolean | undefined): (index: number) => number {
  return stagger === true ? (index) => index * 60 : () => 0;
}

/** 数值轴所在的维度：竖向图表（折线 / 柱状）是 y，条形图是 x，“右轴”落在该维度的第二个实例上 */
export type ValueAxisDimension = 'x' | 'y';

export interface ChartSeriesBuildOptions {
  /** 系列自己没选类型时用哪种 */
  defaultType: 'bar' | 'line';
  /** 数值轴维度，决定右轴写 xAxisIndex 还是 yAxisIndex */
  valueAxis?: ValueAxisDimension;
  /** 折线系列专属配置（平滑 / 面积），柱状系列不需要 */
  lineExtra?: () => Record<string, any>;
}

/**
 * 折线 / 柱状 / 条形的系列构建：系列卡片上的类型、Y 轴、堆叠组都要真正生效。
 * 之前这三个图各自把 type 写死、堆叠只读图表级开关，面板里的选择等于装饰。
 */
export function buildChartSeries(series: unknown, configProps: any, options: ChartSeriesBuildOptions): any[] {
  const secondaryIndexKey = options.valueAxis === 'x' ? 'xAxisIndex' : 'yAxisIndex';
  const staggerDelay = resolveSeriesDelay(configProps?.stagger);
  return objectItems(series).map((item: any, index: number) => {
    const base = applySeriesColor(item);
    // 面板字段不是 ECharts 选项：yAxis 已经换成轴索引，别再原样传给 series
    delete base.yAxis;
    const type = item.type === 'bar' || item.type === 'line' ? item.type : options.defaultType;
    // 系列填了堆叠组就按组名堆，留空则沿用图表级「堆叠」开关（存量的全量堆叠）
    const stack = item.stack || (configProps?.stack ? 'total' : '');
    return {
      ...base,
      type,
      [secondaryIndexKey]: item.yAxis === 'right' ? 1 : 0,
      ...(stack ? { stack } : {}),
      ...(type === 'line' && options.lineExtra ? options.lineExtra() : {}),
      animationDelay: staggerDelay(index),
    };
  });
}

/** 有没有系列用到第二个数值轴：没有就保持单轴，免得白多一条刻度和分隔线 */
export function usesSecondaryAxis(series: unknown[], valueAxis: ValueAxisDimension = 'y'): boolean {
  const indexKey = valueAxis === 'x' ? 'xAxisIndex' : 'yAxisIndex';
  return (Array.isArray(series) ? series : []).some((item: any) => item?.[indexKey] === 1);
}

export function isDataEmpty(values: unknown): boolean {
  return !Array.isArray(values) || values.length === 0;
}

export function isSeriesDataEmpty(series: unknown): boolean {
  const list = Array.isArray(series) ? series : [];
  return list.length === 0 || list.every((item: any) => isDataEmpty(item?.data));
}
