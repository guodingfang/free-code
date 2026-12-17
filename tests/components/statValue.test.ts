import { describe, expect, it } from 'vitest';
import { displayStatValue, resolveStatCompare } from '../../packages/components/src/Functional/StatValue/logic';

describe('displayStatValue', () => {
  it('空值回落 --，0 与 false 正常展示', () => {
    expect(displayStatValue(undefined)).toBe('--');
    expect(displayStatValue(null)).toBe('--');
    expect(displayStatValue('')).toBe('--');
    expect(displayStatValue(0)).toBe('0');
    expect(displayStatValue(12.3)).toBe('12.3');
    expect(displayStatValue('abc')).toBe('abc');
  });
});

describe('resolveStatCompare', () => {
  it('正数补 + 与后缀，负数保留负号，方向对应涨跌', () => {
    expect(resolveStatCompare('190.00')).toEqual({ numeric: 190, direction: 'up', text: '+190.00%' });
    expect(resolveStatCompare('-85.02')).toEqual({ numeric: -85.02, direction: 'down', text: '-85.02%' });
    expect(resolveStatCompare('0')).toEqual({ numeric: 0, direction: 'none', text: '0%' });
  });

  it('已有后缀 / 千分位 / 自定义后缀', () => {
    expect(resolveStatCompare('1,200', ' 元')).toEqual({ numeric: 1200, direction: 'up', text: '+1,200 元' });
    expect(resolveStatCompare('12.5%')).toEqual({ numeric: 12.5, direction: 'up', text: '+12.5%' });
    expect(resolveStatCompare('12.5', '')).toEqual({ numeric: 12.5, direction: 'up', text: '+12.5' });
  });

  it('空值与非数字不画箭头', () => {
    expect(resolveStatCompare(undefined)).toEqual({ direction: 'none', text: '--' });
    expect(resolveStatCompare('--')).toEqual({ direction: 'none', text: '--' });
    expect(resolveStatCompare('暂无')).toEqual({ direction: 'none', text: '暂无' });
  });
});
