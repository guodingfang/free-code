import { beforeEach, describe, expect, it } from 'vitest';
import {
  applyGlobalTheme,
  resetGlobalTheme,
  resolveGlobalTheme,
  useGlobalTheme,
} from '../../apps/renderer-micro/src/composables/microTheme';

/**
 * 父应用（乾坤）主题 → 子应用亮/暗模式。
 *
 * 只在 `state.theme` 明确是 light / dark 时采纳：父应用还没初始化时该字段可能是 undefined，
 * 这时不能把子应用刷成浅色（会闪一下）。
 */
describe('resolveGlobalTheme', () => {
  it('只认 light / dark', () => {
    expect(resolveGlobalTheme('light')).toBe('light');
    expect(resolveGlobalTheme('dark')).toBe('dark');
  });

  it('其它值一律当没传', () => {
    expect(resolveGlobalTheme(undefined)).toBeUndefined();
    expect(resolveGlobalTheme(null)).toBeUndefined();
    expect(resolveGlobalTheme('')).toBeUndefined();
    expect(resolveGlobalTheme('Dark')).toBeUndefined();
    expect(resolveGlobalTheme(true)).toBeUndefined();
    expect(resolveGlobalTheme(0)).toBeUndefined();
  });
});

describe('applyGlobalTheme', () => {
  beforeEach(() => resetGlobalTheme());

  it('取 state.theme 并写入', () => {
    applyGlobalTheme({ theme: 'dark' });
    expect(useGlobalTheme().value).toBe('dark');
  });

  it('主题切换时跟随', () => {
    applyGlobalTheme({ theme: 'dark' });
    applyGlobalTheme({ theme: 'light' });
    expect(useGlobalTheme().value).toBe('light');
  });

  it('state 里没有 theme 时保持原值（父应用未初始化不能把子应用刷成浅色）', () => {
    applyGlobalTheme({ theme: 'dark' });
    applyGlobalTheme({ subAppSocketData: {} });
    expect(useGlobalTheme().value).toBe('dark');
  });

  it('非法值不覆盖当前主题', () => {
    applyGlobalTheme({ theme: 'dark' });
    applyGlobalTheme({ theme: 'blue' });
    expect(useGlobalTheme().value).toBe('dark');
  });

  it('非对象 state 直接忽略，不抛', () => {
    applyGlobalTheme(undefined);
    applyGlobalTheme(null);
    applyGlobalTheme('dark');
    expect(useGlobalTheme().value).toBeUndefined();
  });
});

describe('useGlobalTheme', () => {
  beforeEach(() => resetGlobalTheme());

  it('未收到父应用主题时是 undefined（交给调用方回落到 props.mode）', () => {
    expect(useGlobalTheme().value).toBeUndefined();
  });

  it('reset 后回到 undefined', () => {
    applyGlobalTheme({ theme: 'dark' });
    resetGlobalTheme();
    expect(useGlobalTheme().value).toBeUndefined();
  });
});
