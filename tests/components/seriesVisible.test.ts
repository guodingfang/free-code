import { describe, expect, it } from 'vitest';
import { resolveItemVisible } from '../../packages/components/src/Charts/utils';

describe('resolveItemVisible · 静态开关优先于接口 configField（图表 / 表格列共用）', () => {
  it('静态 false 压过接口「显示」', () => {
    expect(resolveItemVisible({ visible: false }, { visible: true })).toBe(false);
    expect(resolveItemVisible({ visible: false }, undefined)).toBe(false);
  });

  it('静态 true 压过接口「隐藏」——这是「优先级更高」的关键', () => {
    expect(resolveItemVisible({ visible: true }, { visible: false })).toBe(true);
  });

  it('未设置时跟随接口', () => {
    expect(resolveItemVisible({}, { visible: false })).toBe(false);
    expect(resolveItemVisible({}, { visible: true })).toBe(true);
    expect(resolveItemVisible({}, undefined)).toBe(true);
  });

  it('接口项缺失（该系列没被接口接管）时按显示处理', () => {
    expect(resolveItemVisible({ field: 'x' }, null)).toBe(true);
  });
});
