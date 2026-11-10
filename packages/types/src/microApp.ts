/**
 * 页面作为乾坤子应用的配置：只保留运行时消费的两项；入口 / 应用名 / 允许来源属部署层。
 */
export type MicroAppThemeMode = 'inherit' | 'light' | 'dark';

export interface PageMicroAppConfig {
  /** 关闭时子应用挂载会被拒绝；默认关闭 */
  enabled: boolean;
  /** 主题：跟随父应用传入的 mode，或固定浅 / 深 */
  themeMode?: MicroAppThemeMode;
}

export interface MicroAppConfigSource {
  microApp?: PageMicroAppConfig;
}

export const DEFAULT_MICRO_APP_NAME = 'free-code-renderer';

/** 把页面上的局部配置补成完整值；缺省一律视为关闭。 */
export function resolveMicroAppConfig(source?: MicroAppConfigSource | null): Required<PageMicroAppConfig> {
  const config = source?.microApp;
  return {
    enabled: config?.enabled === true,
    themeMode: config?.themeMode ?? 'inherit',
  };
}

export function isMicroAppEnabled(source?: MicroAppConfigSource | null): boolean {
  return source?.microApp?.enabled === true;
}

/** 按页部署多个应用时的应用名约定；共享入口固定 `DEFAULT_MICRO_APP_NAME`，不走这个函数。 */
export function resolveMicroAppPageName(pageId: string): string {
  return pageId ? `free-code-page-${pageId}` : DEFAULT_MICRO_APP_NAME;
}

/** inherit 时用父应用传入的 mode；父应用没传就按浅色，不去读父应用的 html.dark。 */
export function resolveMicroAppThemeMode(
  source: MicroAppConfigSource | null | undefined,
  parentMode?: string | null,
): 'light' | 'dark' {
  const configured = source?.microApp?.themeMode;
  if (configured === 'light' || configured === 'dark') return configured;
  return parentMode === 'dark' ? 'dark' : 'light';
}
