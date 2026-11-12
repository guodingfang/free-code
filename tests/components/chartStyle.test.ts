import { describe, expect, it } from 'vitest';
import { resolveChartRootStyle } from '../../packages/components/src/Charts/chartStyle';

describe('resolveChartRootStyle', () => {
  it('fills the fallback height when the config has none', () => {
    expect(resolveChartRootStyle(undefined, '300px')).toEqual({ height: '300px' });
    expect(resolveChartRootStyle({ width: '100%' }, '300px')).toEqual({ width: '100%', height: '300px' });
  });

  it('keeps an explicit height, including percentage layouts', () => {
    expect(resolveChartRootStyle({ height: '100%' }, '300px')).toEqual({ height: '100%' });
    expect(resolveChartRootStyle({ height: '420px' }, '300px')).toEqual({ height: '420px' });
  });

  it('preserves every other style key', () => {
    expect(resolveChartRootStyle({ padding: '8px', background: '#fff' }, '100px')).toEqual({
      padding: '8px',
      background: '#fff',
      height: '100px',
    });
  });

  it('does not mutate the incoming style object', () => {
    const style = { width: '100%' };
    resolveChartRootStyle(style, '300px');
    expect(style).toEqual({ width: '100%' });
  });
});
