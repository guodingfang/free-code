/**
 * 存在 `config.props.runtimeSort`；访客调整只写浏览器本地，不回写页面。
 */
export type RuntimeSortScope = 'sibling' | 'flexible';

export interface PageRuntimeSortConfig {
  /** 关闭时渲染端不出现任何入口；缺省 = 关闭 */
  enabled: boolean;
  /** sibling：同一容器 / 插槽内换序；flexible：可跨容器移动 */
  scope: RuntimeSortScope;
}

export interface RuntimeSortConfigSource {
  runtimeSort?: Partial<PageRuntimeSortConfig>;
}

export const DEFAULT_RUNTIME_SORT_SCOPE: RuntimeSortScope = 'sibling';

/** 把页面上的局部配置补成完整值；只认显式 true，非法 scope 一律回落同层级。 */
export function resolveRuntimeSortConfig(source?: RuntimeSortConfigSource | null): Required<PageRuntimeSortConfig> {
  const config = source?.runtimeSort;
  return {
    enabled: config?.enabled === true,
    scope: config?.scope === 'flexible' ? 'flexible' : DEFAULT_RUNTIME_SORT_SCOPE,
  };
}
