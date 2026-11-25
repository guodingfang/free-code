import { describe, expect, it } from 'vitest';
import type { VariantDetail } from '../../apps/admin/src/api/modules/aiQuality';
import {
  VARIANT_STATUS_HINT,
  VARIANT_STATUS_LABEL,
  VARIANT_STATUS_OPTIONS,
  VARIANT_STATUS_TAG,
  variantDecisionConflict,
  variantDeltaText,
  variantMetricRows,
} from '../../apps/admin/src/views/ai-quality/variant';

const detailWith = (metrics: {
  baseline: Record<string, number> | null;
  candidate: Record<string, number> | null;
  delta: { errorDelta: number; warningDelta: number } | null;
}): VariantDetail => ({
  id: 'v1',
  scope: 'PROMPT_FRAGMENT',
  content: 'x',
  status: 'adopted',
  reason: 'r',
  version: 1,
  decidedBy: 'auto',
  createdAt: '2026-11-21 09:45:36',
  decidedAt: null,
  lastEvaluatedAt: null,
  baselineMetric: metrics.baseline as VariantDetail['baselineMetric'],
  candidateMetric: metrics.candidate as VariantDetail['candidateMetric'],
  delta: metrics.delta,
  rawMetric: { baseline: '', candidate: '', delta: '' },
});

describe('变体状态表', () => {
  it('五个状态都有中文与配色，不会出现 undefined', () => {
    for (const option of VARIANT_STATUS_OPTIONS) {
      expect(VARIANT_STATUS_LABEL[option.value]).toBeTruthy();
      expect(VARIANT_STATUS_TAG[option.value]).toBeTruthy();
      expect(VARIANT_STATUS_HINT[option.value]).toBeTruthy();
    }
  });

  it('adopted 的配色是绿色（会真的注入生成，必须一眼可辨）', () => {
    expect(VARIANT_STATUS_TAG.adopted).toBe('success');
  });

  it('rejected 是红色、draft / retired 是灰色', () => {
    expect(VARIANT_STATUS_TAG.rejected).toBe('danger');
    expect(VARIANT_STATUS_TAG.draft).toBe('info');
    expect(VARIANT_STATUS_TAG.retired).toBe('info');
  });
});

describe('variantMetricRows · 指标对照', () => {
  it('三项都对齐时给出基线 / 候选 / 差值', () => {
    const rows = variantMetricRows(
      detailWith({
        baseline: { errorCount: 2, warningCount: 6, caseCount: 5 },
        candidate: { errorCount: 0, warningCount: 4, caseCount: 5 },
        delta: { errorDelta: 2, warningDelta: 2 },
      }),
    );
    expect(rows.map((row) => row.key)).toEqual(['errorCount', 'warningCount', 'caseCount']);
    expect(rows[0]).toMatchObject({ baseline: '2', candidate: '0', delta: '2' });
    expect(rows[2]).toMatchObject({ baseline: '5', candidate: '5', delta: '0' });
  });

  it('指标不可解析（null）时返回空数组，由调用方显示降级提示', () => {
    expect(variantMetricRows(detailWith({ baseline: null, candidate: null, delta: null }))).toEqual([]);
  });

  it('只有一侧有指标也不硬凑', () => {
    expect(variantMetricRows(detailWith({ baseline: { errorCount: 1 }, candidate: null, delta: null }))).toEqual([]);
  });

  it('detail 为 null 安全返回空数组', () => {
    expect(variantMetricRows(null)).toEqual([]);
  });
});

describe('variantDeltaText · 裁决规则的一句话结论', () => {
  it('两项都没变差且有提升 → 候选更好', () => {
    expect(variantDeltaText({ errorDelta: 2, warningDelta: 0 })).toContain('候选更好');
  });

  it('任一项变差 → 应淘汰（哪怕另一项提升很大）', () => {
    expect(variantDeltaText({ errorDelta: 5, warningDelta: -1 })).toContain('应淘汰');
    expect(variantDeltaText({ errorDelta: -1, warningDelta: 3 })).toContain('应淘汰');
  });

  it('没有提升（全 0）→ 提升未达阈值，也应淘汰', () => {
    expect(variantDeltaText({ errorDelta: 0, warningDelta: 0 })).toContain('未达阈值');
  });

  it('delta 缺失给占位符', () => {
    expect(variantDeltaText(null)).toBe('—');
  });
});

describe('变体指标新增 invalid / failed', () => {
  it('两臂都有 invalid 时多出一行「渲染不可用」', () => {
    const rows = variantMetricRows({
      baselineMetric: { errorCount: 0, warningCount: 0, caseCount: 5, invalid: 1, failed: 0 },
      candidateMetric: { errorCount: 0, warningCount: 2, caseCount: 5, invalid: 0, failed: 0 },
      delta: { warningDelta: -2, errorDelta: 0 },
    });
    expect(rows.map((row) => row.key)).toContain('invalid');
    const invalid = rows.find((row) => row.key === 'invalid');
    expect(invalid?.baseline).toBe('1');
    expect(invalid?.candidate).toBe('0');
  });

  it('老数据没有 invalid / failed 时不额外加行（不留一行「—」）', () => {
    const rows = variantMetricRows({
      baselineMetric: { errorCount: 0, warningCount: 0, caseCount: 3 },
      candidateMetric: { errorCount: 0, warningCount: 1, caseCount: 3 },
      delta: { warningDelta: -1, errorDelta: 0 },
    });
    expect(rows.map((row) => row.key)).toEqual(['errorCount', 'warningCount', 'caseCount']);
  });

  it('缺 baseline/candidate 时返回空（不能画半边对照）', () => {
    expect(variantMetricRows({ baselineMetric: null, candidateMetric: null, delta: null })).toEqual([]);
  });
});

describe('A/B 结论与状态矛盾提示', () => {
  it('已采纳但指标变差时给出提示（人工覆盖了自动裁决）', () => {
    expect(variantDecisionConflict('adopted', { errorDelta: 0, warningDelta: -2 })).toContain('人工采纳');
  });

  it('已采纳且指标确实更好时不提示', () => {
    expect(variantDecisionConflict('adopted', { errorDelta: 1, warningDelta: 0 })).toBe('');
  });

  it('已淘汰但指标更好时给出提示', () => {
    expect(variantDecisionConflict('rejected', { errorDelta: 2, warningDelta: 1 })).toContain('人工淘汰');
  });

  it('没有指标时不提示（不能凭空说矛盾）', () => {
    expect(variantDecisionConflict('adopted', null)).toBe('');
  });

  it('提升未达阈值也算淘汰结论', () => {
    expect(variantDecisionConflict('adopted', { errorDelta: 0, warningDelta: 0 })).toContain('人工采纳');
  });
});
