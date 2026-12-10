import { describe, expect, it } from 'vitest';
import { MICRO_DEFAULT_ENV, resolveMicroEnv } from '../../apps/renderer-micro/src/composables/microEnv';

/**
 * 子应用当前环境只认父应用注册时的 `props.env`，不看 URL 查询串。
 * 缺失 / 非法一律 dev：开发环境不需要发布就能预览，猜错代价最小。
 */
describe('resolveMicroEnv', () => {
  it('合法环境原样返回', () => {
    expect(resolveMicroEnv('dev')).toBe('dev');
    expect(resolveMicroEnv('test')).toBe('test');
    expect(resolveMicroEnv('pre')).toBe('pre');
    expect(resolveMicroEnv('prod')).toBe('prod');
  });

  it('缺省 / 空串 / 非法值一律按 dev', () => {
    expect(resolveMicroEnv(undefined)).toBe('dev');
    expect(resolveMicroEnv(null)).toBe('dev');
    expect(resolveMicroEnv('')).toBe('dev');
    expect(resolveMicroEnv('production')).toBe('dev');
    expect(resolveMicroEnv('PRD')).toBe('dev');
    expect(resolveMicroEnv(123)).toBe('dev');
  });

  it('模块环境的 prd 不是页面环境名，不能混用', () => {
    // EnvKey 用 prd、页面环境用 prod：传错要落回 dev 而不是「差不多就 prod」
    expect(resolveMicroEnv('prd')).toBe('dev');
  });

  it('缺省常量就是 dev', () => {
    expect(MICRO_DEFAULT_ENV).toBe('dev');
    expect(resolveMicroEnv(undefined)).toBe(MICRO_DEFAULT_ENV);
  });
});
