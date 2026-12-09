import { describe, expect, it } from 'vitest';
import { planAdoptionOnSave, planAgentApplied } from '../../apps/editor/src/ai/agent/adoptionPlan';

/**
 * 采用率上报的判定规则。这几条错了不会报错、只会让数据静默错位：
 * 「只应用没保存」被记成采用、「改过」被记成原样、「换一版」丢掉上一版的丢弃信号。
 */

describe('planAgentApplied · 应用到画布', () => {
  it('首次应用不产生上报（还没保存，不能算采用）', () => {
    const result = planAgentApplied(null, 'run-1', 'page-1', 'snapshot-a');
    expect(result.report).toBeNull();
    expect(result.pending).toEqual({ runId: 'run-1', pageId: 'page-1', appliedSnapshot: 'snapshot-a' });
  });

  it('同一 run 重复应用不报丢弃（用户可能点两次应用）', () => {
    const first = planAgentApplied(null, 'run-1', 'page-1', 'snapshot-a');
    const second = planAgentApplied(first.pending, 'run-1', 'page-1', 'snapshot-a');
    expect(second.report).toBeNull();
  });

  it('换了另一版重新应用：上一版按 discarded 报掉（这就是「重新生成」）', () => {
    const first = planAgentApplied(null, 'run-1', 'page-1', 'snapshot-a');
    const second = planAgentApplied(first.pending, 'run-2', 'page-1', 'snapshot-b');
    // pageId 必带：采集按 (messageId, pageId) 配对，缺了采不到样本；
    // 丢弃报的是上一版**所属页面**，不是当前页
    expect(second.report).toEqual({ runId: 'run-1', action: 'discarded', pageId: 'page-1' });
    expect(second.pending.runId).toBe('run-2');
  });
});

describe('planAdoptionOnSave · 保存成功', () => {
  const pending = { runId: 'run-1', pageId: 'page-1', appliedSnapshot: 'snapshot-a' };

  it('保存时画面与应用那一刻一致 → asIs（原样采用）', () => {
    expect(planAdoptionOnSave(pending, 'page-1', 'snapshot-a')).toEqual({
      runId: 'run-1',
      action: 'asIs',
      pageId: 'page-1',
    });
  });

  it('保存时画面变了 → edited（改后采用）', () => {
    expect(planAdoptionOnSave(pending, 'page-1', 'snapshot-b')).toEqual({
      runId: 'run-1',
      action: 'edited',
      pageId: 'page-1',
    });
  });

  it('空白与内容都被当作精确比较（不做 trim / 归一）', () => {
    // 快照是多层 JSON 序列化结果，任何差异都意味着用户动过画布
    expect(planAdoptionOnSave(pending, 'page-1', 'snapshot-a ')?.action).toBe('edited');
  });
});

describe('planAdoptionOnSave · 换页面后不上报', () => {
  const pending = { runId: 'run-1', pageId: 'page-1', appliedSnapshot: 'snapshot-a' };

  it('保存别的页面时不报（否则 A 页的采用会挂到 B 页的生成上）', () => {
    expect(planAdoptionOnSave(pending, 'page-2', 'snapshot-a')).toBeNull();
  });

  it('同一页面才报', () => {
    expect(planAdoptionOnSave(pending, 'page-1', 'snapshot-a')).not.toBeNull();
  });
});
