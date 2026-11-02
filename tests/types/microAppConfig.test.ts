import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MICRO_APP_NAME,
  isMicroAppEnabled,
  resolveMicroAppConfig,
  resolveMicroAppPageName,
  resolveMicroAppThemeMode,
  type PageMicroAppConfig,
} from '../../packages/types/src/microApp';
import { createDefaultPageConfig } from '../../packages/types/src/index';

const enabledConfig = (overrides: Partial<PageMicroAppConfig> = {}): PageMicroAppConfig => ({
  enabled: true,
  ...overrides,
});

describe('resolveMicroAppConfig', () => {
  it('treats a missing config as disabled', () => {
    expect(resolveMicroAppConfig(undefined)).toEqual({ enabled: false, themeMode: 'inherit' });
    expect(resolveMicroAppConfig({})).toEqual({ enabled: false, themeMode: 'inherit' });
  });

  it('only enables on an explicit true', () => {
    expect(resolveMicroAppConfig({ microApp: enabledConfig() })).toEqual({ enabled: true, themeMode: 'inherit' });
    expect(isMicroAppEnabled({ microApp: enabledConfig() })).toBe(true);
    expect(isMicroAppEnabled({ microApp: { enabled: false } })).toBe(false);
    expect(isMicroAppEnabled(createDefaultPageConfig())).toBe(false);
  });
});

describe('resolveMicroAppPageName', () => {
  it('derives the per-page name from the page id', () => {
    expect(resolveMicroAppPageName('42')).toBe('free-code-page-42');
    expect(resolveMicroAppPageName('')).toBe(DEFAULT_MICRO_APP_NAME);
  });
});

describe('resolveMicroAppThemeMode', () => {
  it('follows the parent mode when inherit', () => {
    expect(resolveMicroAppThemeMode({ microApp: enabledConfig() }, 'dark')).toBe('dark');
    expect(resolveMicroAppThemeMode({ microApp: enabledConfig() }, 'light')).toBe('light');
    expect(resolveMicroAppThemeMode({ microApp: enabledConfig() }, undefined)).toBe('light');
  });

  it('lets an explicit page mode win over the parent', () => {
    expect(resolveMicroAppThemeMode({ microApp: enabledConfig({ themeMode: 'dark' }) }, 'light')).toBe('dark');
    expect(resolveMicroAppThemeMode({ microApp: enabledConfig({ themeMode: 'light' }) }, 'dark')).toBe('light');
  });
});
