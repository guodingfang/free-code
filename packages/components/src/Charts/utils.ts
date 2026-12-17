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
 * 结构保留、API 只填配置了 field 的系列；数据未就绪时映射系列为空数组。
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
 * 饼图行 → { name, value }；未配置字段时回退行字段，兼容 [{ name, value }] 存量数据。
 */
export function mapPieRows(rows: unknown, nameField: string, valueField: string): any[] | undefined {
  if (!Array.isArray(rows)) return undefined;
  return objectItems(rows).map((row: any) => {
    const name = nameField ? row[nameField] : row.name;
    const rawValue = valueField ? row[valueField] : row.value;
    return { name: name ?? '', value: toNumber(rawValue) };
  });
}

/** 地图区域行 → { name, value }；区域名要能对上 GeoJSON 的 feature name，空名行不参与着色。 */
export function mapRegionRows(rows: unknown, nameField: string, valueField: string): any[] | undefined {
  if (!Array.isArray(rows)) return undefined;
  return objectItems(rows)
    .map((row: any) => {
      const name = nameField ? row[nameField] : row.name;
      const rawValue = valueField ? row[valueField] : row.value;
      return { name: name == null ? '' : String(name), value: toNumber(rawValue) };
    })
    .filter((item: any) => item.name !== '');
}

/**
 * 迷你图表行 → number[]；行是数字直接取，是对象按 valueField 取。
 */
export function mapTinyValues(rows: unknown, valueField: string): number[] | undefined {
  if (!Array.isArray(rows)) return undefined;
  return rows.map((row: any) => {
    if (row && typeof row === 'object') return toNumber(valueField ? row[valueField] : row.value);
    return toNumber(row);
  });
}

/**
 * 绑定数据源时的加载 / 错误态，未绑定返回 null。
 */
export function resolveApiOverlay(config: any): { loading: boolean; error: any } | null {
  if (!config?.api?.apiId) return null;
  return { loading: !!config?.props?.loading, error: config?.props?.error ?? null };
}

/**
 * 动画参数只在显式配置后覆盖 ECharts 默认值，避免改存量页面时长。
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
  // visible 是面板的显隐开关，不是 ECharts 系列选项：过滤发生在 buildChartSeries，别透传
  delete rest.visible;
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
 * 折线 / 柱状 / 条形系列构建：类型、Y 轴、堆叠组都要真正生效。
 */
/**
 * 数据项显隐（图表系列 / 表格列共用）：**静态开关优先于接口字段**。
 *
 * - `visible === false` → 隐藏（即使接口 configField 说显示）
 * - `visible === true`  → 显示（即使接口 configField 说隐藏）
 * - 未设置 → 跟随接口 configField（`{ [field]: { visible: false } }`）
 *
 * 三态是必要的：只做「任一为 false 就隐藏」的话，用户手动打开开关会被接口数据压回去。
 */
export function resolveItemVisible(item: any, configEntry?: any): boolean {
  // visibleWhen：表达式在 resolveConfig 里已求值成布尔（列/系列通用）
  if (item && item.visibleWhen !== undefined && item.visibleWhen !== null && item.visibleWhen !== '') {
    return Boolean(item.visibleWhen);
  }
  if (item?.visible === false) return false;
  if (item?.visible === true) return true;
  return !configEntry || configEntry.visible !== false;
}

export function buildChartSeries(series: unknown, configProps: any, options: ChartSeriesBuildOptions): any[] {
  const secondaryIndexKey = options.valueAxis === 'x' ? 'xAxisIndex' : 'yAxisIndex';
  const staggerDelay = resolveSeriesDelay(configProps?.stagger);
  // 静态隐藏的系列直接不进 ECharts：null 占位会让图例残留一条空项
  return objectItems(series)
    .filter((item: any) => item.visible !== false)
    .map((item: any, index: number) => {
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
