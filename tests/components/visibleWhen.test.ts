import { describe, expect, it } from 'vitest';
import { resolveItemVisible } from '../../packages/components/src/Charts/utils';

describe('列 / 系列级条件显隐 resolveItemVisible', () => {
  it('visibleWhen 为 false 压过静态 visible: true', () => {
    expect(resolveItemVisible({ visible: true, visibleWhen: false }, undefined)).toBe(false);
  });

  it('visibleWhen 为 true 压过接口隐藏', () => {
    expect(resolveItemVisible({ visibleWhen: true }, { visible: false })).toBe(true);
  });

  it('没有配 visibleWhen 时沿用原逻辑', () => {
    expect(resolveItemVisible({ visible: false }, { visible: true })).toBe(false);
    expect(resolveItemVisible({ visible: true }, { visible: false })).toBe(true);
    expect(resolveItemVisible({}, { visible: false })).toBe(false);
  });
});
