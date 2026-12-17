/**
 * 渲染端接口 Mock：访客可在「页面定制」里把页面接口切到模拟数据查看。
 *
 * 页面配置只控制是否允许；具体哪些接口开启 Mock 只存在访客浏览器。
 */
export interface PageRuntimeMockConfig {
  /** 是否允许访客使用接口 Mock；缺省 = 不允许 */
  enabled: boolean;
}

export interface RuntimeMockConfigSource {
  runtimeMock?: Partial<PageRuntimeMockConfig>;
}

export function resolveRuntimeMockConfig(source?: RuntimeMockConfigSource | null): Required<PageRuntimeMockConfig> {
  return {
    enabled: source?.runtimeMock?.enabled === true,
  };
}
