import { describe, expect, it } from 'vitest';
import { toLesson } from '../../apps/admin/src/api/modules/aiLessons';

/**
 * 规则台账的归一化。踩过的坑都在这几条里：
 * `stats.counts` 是字符串（同响应里 verdicts 是数字）、可选块可能整块缺、
 * 枚举认不出时不能编造（会渲染出没定义的样式键）。
 */

describe('toLesson · 基本形状', () => {
  it('保留正文与证据（正文是这条规则的全部内容，不能丢）', () => {
    const lesson = toLesson({
      id: 'l1',
      kind: 'DATA_BINDING',
      tier: 'judgment',
      status: 'active',
      text: '图表必须绑定数据来源',
      evidence: { count: 3, runId: 'r1', check: 'hasDataSource', samples: ['P2-G03 · hasDataSource'] },
    });
    expect(lesson?.text).toBe('图表必须绑定数据来源');
    expect(lesson?.evidence?.count).toBe(3);
    expect(lesson?.evidence?.samples).toHaveLength(1);
  });

  it('缺 id 返回 null（避免渲染出无 key 的列表项）', () => {
    expect(toLesson({ text: 'x' })).toBeNull();
    expect(toLesson(null)).toBeNull();
  });

  it('字符串型计数转数值（Long 序列化）', () => {
    const lesson = toLesson({ id: 'l1', injectionCount: '12', evidenceCount: '3', version: '2' });
    expect(lesson?.injectionCount).toBe(12);
    expect(lesson?.evidenceCount).toBe(3);
    expect(lesson?.version).toBe(2);
  });
});

describe('toLesson · 枚举兜底', () => {
  it('未知 kind 回落 REQUIREMENT，未知 tier 回落 judgment（judgment 需要人工，安全侧）', () => {
    const lesson = toLesson({ id: 'l1', kind: 'weird', tier: 'weird' });
    expect(lesson?.kind).toBe('REQUIREMENT');
    expect(lesson?.tier).toBe('judgment');
  });

  it('未知 status 回落 draft（不显示成「生效中」）', () => {
    expect(toLesson({ id: 'l1', status: 'weird' })?.status).toBe('draft');
  });

  it('未知 verdict 回落 unknown（不能让渲染层拿到没定义的样式键）', () => {
    expect(toLesson({ id: 'l1', verdict: 'weird' })?.verdict).toBe('unknown');
  });
});

describe('toLesson · 空值语义', () => {
  it('effectDelta 缺省是 null，不是 0（0 会被读成「无变化」）', () => {
    const lesson = toLesson({ id: 'l1', effectDelta: null });
    expect(lesson?.effectDelta).toBeNull();
  });

  it('effectDelta 为 0 时保留 0（真的有数据且无变化）', () => {
    expect(toLesson({ id: 'l1', effectDelta: 0 })?.effectDelta).toBe(0);
  });

  it('evidence 整块缺失时是 null，不是抛错', () => {
    const lesson = toLesson({ id: 'l1' });
    expect(lesson?.evidence).toBeNull();
  });

  it('数组字段缺失时是空数组（渲染层不用判 undefined）', () => {
    const lesson = toLesson({ id: 'l1' });
    expect(lesson?.targetCodes).toEqual([]);
    expect(lesson?.appliesTo).toEqual([]);
    expect(lesson?.whenKeywords).toEqual([]);
  });
});
