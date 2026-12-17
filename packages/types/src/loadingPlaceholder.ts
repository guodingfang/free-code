/**
 * 组件数据加载占位（骨架屏 / loading）。
 *
 * 页面设置给默认值（默认开启）；组件可在 config.loadingPlaceholder 单独覆盖 enabled / mode。
 */
export type LoadingPlaceholderMode = 'skeleton' | 'loading';

export interface LoadingPlaceholderConfig {
  /** 缺省 = 开启 */
  enabled: boolean;
  /** skeleton = 骨架屏；loading = 加载中遮罩 */
  mode: LoadingPlaceholderMode;
}

export interface LoadingPlaceholderConfigSource {
  loadingPlaceholder?: Partial<LoadingPlaceholderConfig>;
}

/** 组件级覆盖：字段缺省 = 跟随页面设置 */
export interface ComponentLoadingPlaceholderOverride {
  enabled?: boolean;
  mode?: LoadingPlaceholderMode;
}

export const DEFAULT_LOADING_PLACEHOLDER_MODE: LoadingPlaceholderMode = 'skeleton';

/**
 * 自带加载态（loading 遮罩 / 骨架）的组件：默认沿用自身的 loading，不再套通用骨架屏。
 * 页面/组件关闭占位时仍会压制它们的 loading，保证「可关闭」对所有组件一致。
 */
export const NATIVE_LOADING_COMPONENT_TYPES = [
  'TablePro',
  'ChartPro',
  'PieChart',
  'LineChart',
  'ColumnChart',
  'BarChart',
  'TinyLine',
  'TinyColumn',
  'MapChart',
  'CardPro',
  'DataCard',
] as const;

export function usesNativeLoadingState(type?: string | null): boolean {
  return !!type && (NATIVE_LOADING_COMPONENT_TYPES as readonly string[]).includes(type);
}

export function resolveLoadingPlaceholderConfig(
  source?: LoadingPlaceholderConfigSource | null,
): LoadingPlaceholderConfig {
  const config = source?.loadingPlaceholder;
  return {
    enabled: config?.enabled !== false,
    mode: config?.mode === 'loading' ? 'loading' : DEFAULT_LOADING_PLACEHOLDER_MODE,
  };
}

export function resolveComponentLoadingPlaceholderConfig(
  pageSource: LoadingPlaceholderConfigSource | null | undefined,
  override?: ComponentLoadingPlaceholderOverride | null,
  options: { nativeDefaultMode?: boolean; pageDefaultApplies?: boolean } = {},
): LoadingPlaceholderConfig {
  const page = resolveLoadingPlaceholderConfig(pageSource);
  const explicitPageMode = pageSource?.loadingPlaceholder?.mode;
  // 页面没显式选样式时，自带 loading 的组件默认 loading（不是骨架屏）
  const defaultMode = explicitPageMode ?? (options.nativeDefaultMode ? 'loading' : page.mode);
  const defaultEnabled = options.pageDefaultApplies === false ? false : page.enabled;
  return {
    enabled: typeof override?.enabled === 'boolean' ? override.enabled : defaultEnabled,
    mode: override?.mode === 'loading' || override?.mode === 'skeleton' ? override.mode : defaultMode,
  };
}
