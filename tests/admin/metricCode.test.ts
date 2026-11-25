import { describe, expect, it } from 'vitest';
import { METRIC_CODE_PATTERN, createRandomMetricCode } from '../../apps/admin/src/views/knowledge/metrics/metricCode';

describe('createRandomMetricCode', () => {
  it('produces codes accepted by the backend pattern', () => {
    for (let index = 0; index < 200; index += 1) {
      expect(createRandomMetricCode()).toMatch(METRIC_CODE_PATTERN);
    }
  });

  it('keeps the M prefix and a 6 character suffix', () => {
    const code = createRandomMetricCode();
    expect(code).toHaveLength(7);
    expect(code.startsWith('M')).toBe(true);
    expect(code.slice(1)).toMatch(/^[0-9A-Z]{6}$/);
  });

  it('does not repeat itself across consecutive draws', () => {
    const codes = new Set(Array.from({ length: 100 }, () => createRandomMetricCode()));
    expect(codes.size).toBe(100);
  });
});
