import { describe, expect, it } from 'vitest';
import { DEFAULT_RUNTIME_SORT_SCOPE, resolveRuntimeSortConfig } from '../../packages/types/src/runtimeSort';
import { createDefaultPageConfig, type PageConfig } from '../../packages/types/src/index';

describe('resolveRuntimeSortConfig', () => {
  it('is disabled by default, including on freshly created pages', () => {
    expect(resolveRuntimeSortConfig(undefined)).toEqual({ enabled: false, scope: 'sibling' });
    expect(resolveRuntimeSortConfig({})).toEqual({ enabled: false, scope: 'sibling' });
    expect(createDefaultPageConfig().props?.runtimeSort).toBeUndefined();
  });

  it('only enables on an explicit true', () => {
    expect(resolveRuntimeSortConfig({ runtimeSort: { enabled: true } }).enabled).toBe(true);
    expect(resolveRuntimeSortConfig({ runtimeSort: { enabled: false } }).enabled).toBe(false);
    // 存量页面 / 手改过的 JSON 可能塞进来奇怪的值，非 true 一律关
    expect(resolveRuntimeSortConfig({ runtimeSort: { enabled: 'true' as unknown as boolean } }).enabled).toBe(false);
  });

  it('falls back to the sibling scope for unknown values', () => {
    expect(resolveRuntimeSortConfig({ runtimeSort: { enabled: true } }).scope).toBe(DEFAULT_RUNTIME_SORT_SCOPE);
    expect(
      resolveRuntimeSortConfig({ runtimeSort: { enabled: true, scope: 'cross' as unknown as 'sibling' } }).scope,
    ).toBe('sibling');
    expect(resolveRuntimeSortConfig({ runtimeSort: { enabled: true, scope: 'flexible' } }).scope).toBe('flexible');
  });

  it('reads the config from page config props', () => {
    const config: PageConfig = createDefaultPageConfig();
    config.props = { ...(config.props ?? {}), runtimeSort: { enabled: true, scope: 'flexible' } };
    expect(resolveRuntimeSortConfig(config.props)).toEqual({ enabled: true, scope: 'flexible' });
  });
});
