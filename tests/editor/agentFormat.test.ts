import { describe, expect, it } from 'vitest';
import {
  defaultPageName,
  formatBeijingTime,
  formatDuration,
  truncateText,
} from '../../apps/editor/src/ai/agent/format';

describe('formatBeijingTime', () => {
  it('converts the backend UTC timestamp to Asia/Shanghai', () => {
    expect(formatBeijingTime('2026-11-16T03:00:21.078242+00:00')).toBe('2026-11-16 11:00');
  });

  it('keeps the calendar day across midnight UTC', () => {
    expect(formatBeijingTime('2026-11-16T17:30:00Z')).toBe('2026-11-17 01:30');
  });

  it('returns a dash for empty or invalid values', () => {
    expect(formatBeijingTime('')).toBe('—');
    expect(formatBeijingTime(null)).toBe('—');
    expect(formatBeijingTime('not-a-date')).toBe('—');
  });
});

describe('formatDuration', () => {
  it('formats millisecond, second and minute ranges', () => {
    expect(formatDuration(18800)).toBe('18.8s');
    expect(formatDuration(2000)).toBe('2s');
    expect(formatDuration(95000)).toBe('1分35秒');
    expect(formatDuration(640)).toBe('640ms');
  });

  it('returns a dash for missing values', () => {
    expect(formatDuration(null)).toBe('—');
    expect(formatDuration(undefined)).toBe('—');
    expect(formatDuration(-1)).toBe('—');
  });
});

describe('truncateText / defaultPageName', () => {
  it('collapses whitespace and truncates with an ellipsis', () => {
    expect(truncateText('  a\n b  ')).toBe('a b');
    expect(truncateText('x'.repeat(70))).toHaveLength(61);
  });

  it('gives the approve form a fallback title', () => {
    expect(defaultPageName('   ')).toBe('Agent 生成页面');
    expect(defaultPageName('营收总览页面')).toBe('营收总览页面');
  });
});
