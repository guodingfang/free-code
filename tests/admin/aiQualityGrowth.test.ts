import { describe, expect, it } from 'vitest';
import { parseMetricJson, type GrowthTrendPoint } from '../../apps/admin/src/api/modules/aiQuality';

/**
 * 指纹断线是「成长趋势」最容易被写成 bug 的地方：
 * 不断开会把两次不同生成条件的结果连成一条虚假曲线。
 * 这里复刻组件里的分段逻辑，把它钉住。
 */
function segmentByFingerprint(points: GrowthTrendPoint[]): GrowthTrendPoint[][] {
  const groups: GrowthTrendPoint[][] = [];
  points.forEach((point) => {
    const last = groups[groups.length - 1];
    if (!last || last[last.length - 1]?.fingerprintHash !== point.fingerprintHash) {
      groups.push([point]);
      return;
    }
    groups[groups.length - 1] = [...last, point];
  });
  return groups;
}

const point = (date: string, fingerprintHash: string): GrowthTrendPoint => ({
  date,
  fingerprintHash,
  sampleCount: 1,
  successCount: 1,
  successRate: 1,
  errorFreeRate: 1,
  structureRate: 1,
  warningRate: 0,
  firstPassRate: 1,
  avgWarnings: 0,
  propTypeRate: 0,
});

describe('成长趋势 · 按指纹断线', () => {
  it('全部同指纹时只有一段', () => {
    const segments = segmentByFingerprint([point('d1', 'aaaa'), point('d2', 'aaaa'), point('d3', 'aaaa')]);
    expect(segments).toHaveLength(1);
    expect(segments[0]).toHaveLength(3);
  });

  it('指纹变化处切段，两段不共享断点（共享会跨断点连线）', () => {
    const segments = segmentByFingerprint([point('d1', 'aaaa'), point('d2', 'aaaa'), point('d3', 'bbbb')]);
    expect(segments).toHaveLength(2);
    expect(segments[0].map((item) => item.date)).toEqual(['d1', 'd2']);
    expect(segments[1].map((item) => item.date)).toEqual(['d3']);
  });

  it('任何一段内部都不会混入两个不同指纹（否则线会跨过断点）', () => {
    const segments = segmentByFingerprint([point('d1', 'a'), point('d2', 'b'), point('d3', 'b'), point('d4', 'c')]);
    segments.forEach((segment) => {
      expect(new Set(segment.map((item) => item.fingerprintHash)).size).toBe(1);
    });
    expect(segments.map((segment) => segment.length)).toEqual([1, 2, 1]);
  });

  it('每点指纹都不同：每个点自成一段，全部是单点段', () => {
    const segments = segmentByFingerprint([point('d1', 'a'), point('d2', 'b'), point('d3', 'c')]);
    expect(segments).toHaveLength(3);
    expect(segments.every((segment) => segment.length === 1)).toBe(true);
  });

  it('单点 / 空列表不产生空段', () => {
    expect(segmentByFingerprint([point('d1', 'a')])).toHaveLength(1);
    expect(segmentByFingerprint([])).toHaveLength(0);
  });

  it('指纹为空串时按「同一个指纹」处理，不会每天断一次', () => {
    const segments = segmentByFingerprint([point('d1', ''), point('d2', ''), point('d3', '')]);
    expect(segments).toHaveLength(1);
  });
});

describe('variant 指标 JSON 字符串解析', () => {
  it('合法 JSON 字符串解析成对象', () => {
    const result = parseMetricJson('{"errorCount":0,"warningCount":2,"caseCount":5}');
    expect(result.parsed).toEqual({ errorCount: 0, warningCount: 2, caseCount: 5 });
    expect(result.raw).toContain('errorCount');
  });

  it('已经是对象（后端换成直接下发）也接受', () => {
    expect(parseMetricJson({ errorCount: 1 }).parsed).toEqual({ errorCount: 1 });
  });

  it('非法 JSON 返回 null 但保留原文，展示层可降级', () => {
    const result = parseMetricJson('not json at all');
    expect(result.parsed).toBeNull();
    expect(result.raw).toBe('not json at all');
  });

  it('null / 空串 / JSON 数组都当成不可用', () => {
    expect(parseMetricJson(null).parsed).toBeNull();
    expect(parseMetricJson('').parsed).toBeNull();
    expect(parseMetricJson('[1,2,3]').parsed).toBeNull();
  });
});
