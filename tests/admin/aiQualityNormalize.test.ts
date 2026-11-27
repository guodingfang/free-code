import { describe, expect, it } from 'vitest';
import { toGrowthSummaryFrom, toQualitySuggestion, toTrendPoint } from '../../apps/admin/src/api/modules/aiQuality';
import { toEvalTask } from '../../apps/admin/src/api/modules/aiEval';

/**
 * 这些断言对应后端实测形状（2026-11-24），每条都是踩过的坑：
 * Long 序列化成字符串、可选块整块缺键、evidence 只含出现过的桶。
 * 归一化一旦失守，页面表现为「数字拼串」「构成图塌陷」「访问 undefined 抛错」。
 */

describe('growth summary 归一化', () => {
  it('outcomes 五键缺失时补 0（缺键会让构成图塌陷）', () => {
    const summary = toGrowthSummaryFrom({ outcomes: { success: 10 } });
    expect(summary.outcomes).toEqual({ success: 10, timeout: 0, empty: 0, error: 0, cancelled: 0 });
  });

  it('outcomes 整块缺失时也给出全 0', () => {
    const summary = toGrowthSummaryFrom({});
    expect(summary.outcomes.timeout).toBe(0);
    expect(summary.outcomes.cancelled).toBe(0);
  });

  it('adoption.reported 为 0 时比率是 null，不是 0（0 会被读成质量灾难）', () => {
    const summary = toGrowthSummaryFrom({
      adoption: { reported: 0, asIsCount: 0, editedCount: 0, discardedCount: 0, adoptedRate: null, asIsRate: null },
    });
    expect(summary.adoption.reported).toBe(0);
    expect(summary.adoption.adoptedRate).toBeNull();
  });

  it('structureRate 缺失时回退 errorFreeRate（两者同值，后端两处都可能缺）', () => {
    expect(toGrowthSummaryFrom({ errorFreeRate: 0.96 }).structureRate).toBe(0.96);
    expect(toGrowthSummaryFrom({ structureRate: 0.9, errorFreeRate: 0.96 }).structureRate).toBe(0.9);
  });

  it('attribution.counts 缺失时为空对象、evidence 缺键不抛错', () => {
    const summary = toGrowthSummaryFrom({ attribution: { attributed: 3 } });
    expect(summary.attribution.counts).toEqual({});
    expect(summary.attribution.evidence).toEqual({});
    expect(summary.attribution.attributed).toBe(3);
  });

  it('attribution.evidence 只有出现过的桶（缺键不是空数组）', () => {
    const summary = toGrowthSummaryFrom({
      attribution: { attributed: 6, counts: { structure: 6 }, evidence: { structure: [{ item: 'X', count: 6 }] } },
    });
    expect(summary.attribution.evidence.structure).toHaveLength(1);
    expect(summary.attribution.evidence.timeout).toBeUndefined();
  });

  it('knowledge 的 uplift 为 null 时保留 null（表示样本不足，不是 0）', () => {
    const summary = toGrowthSummaryFrom({
      knowledge: { retrievalCoverage: 0, citationUplift: null, exemplarHitRate: 0, exemplarUplift: null },
    });
    expect(summary.knowledge.citationUplift).toBeNull();
    expect(summary.knowledge.exemplarUplift).toBeNull();
  });

  it('字符串型计数转成数值（避免 "286" + 1 拼成 "2861"）', () => {
    const summary = toGrowthSummaryFrom({ sampleCount: '286', successCount: '280', failureCount: '6' });
    expect(summary.sampleCount).toBe(286);
    expect(summary.sampleCount + 1).toBe(287);
  });
});

describe('trend point 归一化', () => {
  it('当日无成功样本时四个比率为 null → 画图要断线，不能当 0', () => {
    const point = toTrendPoint({ date: '2026-11-24', sampleCount: 3, successCount: 0 });
    expect(point.errorFreeRate).toBeNull();
    expect(point.structureRate).toBeNull();
    expect(point.firstPassRate).toBeNull();
    expect(point.successCount).toBe(0);
  });

  it('structureRate 缺失时回退 errorFreeRate', () => {
    expect(toTrendPoint({ errorFreeRate: 0.8 }).structureRate).toBe(0.8);
  });
});

describe('评测任务归一化', () => {
  it('estimate 的 minutes 是字符串时转成数值', () => {
    const task = toEvalTask({ taskId: 't1', total: '11', done: '4', progress: '36' });
    expect(task?.total).toBe(11);
    expect(task?.progress).toBe(36);
  });

  it('未知 status 回落 queued；未知 stage 返回 null（不能谎报排队中）', () => {
    const task = toEvalTask({ taskId: 't1', status: 'weird', stage: 'weird' });
    expect(task?.status).toBe('queued');
    expect(task?.stage).toBeNull();
  });

  it('缺 taskId 返回 null（不产生无法取消的空任务）', () => {
    expect(toEvalTask({ status: 'running' })).toBeNull();
    expect(toEvalTask(null)).toBeNull();
  });

  it('runnerOnline 只认布尔 true（"true" 字符串不算在线）', () => {
    expect(toEvalTask({ taskId: 't1', runnerOnline: true })?.runnerOnline).toBe(true);
    expect(toEvalTask({ taskId: 't1', runnerOnline: 'true' })?.runnerOnline).toBe(false);
  });
});

describe('建议队列归一化', () => {
  it('actionPayload 是 JSON 字符串，要解析成对象', () => {
    const item = toQualitySuggestion({
      id: 's1',
      actionPayload: '{"action":"propose-variant"}',
    });
    expect(item?.actionPayload).toEqual({ action: 'propose-variant' });
    expect(item?.actionPayloadRaw).toBe('{"action":"propose-variant"}');
  });

  it('actionPayload 非法 JSON 时给 null，但保留原文', () => {
    const item = toQualitySuggestion({ id: 's1', actionPayload: 'not-json' });
    expect(item?.actionPayload).toBeNull();
    expect(item?.actionPayloadRaw).toBe('not-json');
  });

  it('未知 verdict 回落 unknown（不能让渲染层拿到没定义的样式键）', () => {
    expect(toQualitySuggestion({ id: 's1', verdict: 'weird' })?.verdict).toBe('unknown');
  });

  it('缺 id 返回 null', () => {
    expect(toQualitySuggestion({ title: 'x' })).toBeNull();
  });
});

describe('A/B 任务归一化', () => {
  it('variantId / currentCase 要保留（缺 currentCase 长任务会像卡死）', () => {
    const task = toEvalTask({
      taskId: 't1',
      mode: 'ab',
      status: 'running',
      variantId: 'v-1',
      currentCase: '候选:P2-G05',
    });
    expect(task?.mode).toBe('ab');
    expect(task?.variantId).toBe('v-1');
    expect(task?.currentCase).toBe('候选:P2-G05');
  });

  it('mode 只认 struct / full / ab，其余回落 struct', () => {
    expect(toEvalTask({ taskId: 't1', mode: 'ab' })?.mode).toBe('ab');
    expect(toEvalTask({ taskId: 't1', mode: 'full' })?.mode).toBe('full');
    expect(toEvalTask({ taskId: 't1', mode: 'weird' })?.mode).toBe('struct');
  });

  it('普通任务没有 variantId / currentCase 时是 null，不是空串', () => {
    const task = toEvalTask({ taskId: 't1', mode: 'struct' });
    expect(task?.variantId).toBeNull();
    expect(task?.currentCase).toBeNull();
  });
});

describe('stage 契约（后端 2026-11-26 拆成 stage + stageText）', () => {
  it('8 个合法 stage 全部认得（含 render 与 ab_*）', () => {
    for (const stage of [
      'queued',
      'generate',
      'render',
      'ab_baseline',
      'ab_candidate',
      'ab_decide',
      'done',
      'cancelled',
    ]) {
      expect(toEvalTask({ taskId: 't1', stage })?.stage).toBe(stage);
    }
  });

  it('已随漂移删除的 drift / apply / publish 不再被当成合法 stage', () => {
    for (const stage of ['drift', 'apply', 'publish']) {
      expect(toEvalTask({ taskId: 't1', stage })?.stage).toBeNull();
    }
  });

  it('stageText 原样保留（含动态内容）', () => {
    const task = toEvalTask({ taskId: 't1', stage: 'generate', stageText: '已完成 P2-G09' });
    expect(task?.stageText).toBe('已完成 P2-G09');
  });

  it('stageText 缺省时是 null，不是空串', () => {
    expect(toEvalTask({ taskId: 't1', stage: 'queued' })?.stageText).toBeNull();
  });

  it('stage=done 不代表成功：成败只看 status', () => {
    const failed = toEvalTask({ taskId: 't1', stage: 'done', status: 'failed' });
    expect(failed?.stage).toBe('done');
    expect(failed?.status).toBe('failed');
  });

  it('hint 字段保留（后端给的卡住原因）', () => {
    expect(toEvalTask({ taskId: 't1', hint: '等待 runner' })?.hint).toBe('等待 runner');
  });
});

describe('adoption 口径（2026-11-27 后端口径变更）', () => {
  it('保留 reportingCoverage：采用率的分母是「已上报数」，必须带覆盖率', () => {
    const summary = toGrowthSummaryFrom({
      sampleCount: 295,
      adoption: {
        reported: 7,
        asIsCount: 0,
        editedCount: 7,
        discardedCount: 0,
        adoptedRate: 1,
        asIsRate: 0,
        reportingCoverage: 0.0238,
      },
    });
    expect(summary.adoption.reportingCoverage).toBe(0.0238);
    expect(summary.adoption.reported).toBe(7);
    // 100% 采纳但只覆盖 2.4% 的生成：这两个数必须能同时拿到
    expect(summary.adoption.adoptedRate).toBe(1);
  });

  it('老后端没有 reportingCoverage 时为 null（不是 0）', () => {
    const summary = toGrowthSummaryFrom({ adoption: { reported: 0, adoptedRate: null, asIsRate: null } });
    expect(summary.adoption.reportingCoverage).toBeNull();
  });
});
