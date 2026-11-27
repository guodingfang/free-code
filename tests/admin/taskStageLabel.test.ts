import { describe, expect, it } from 'vitest';
import { stageTextCoversCase, taskStageLabel } from '../../apps/admin/src/views/ai-quality/taskLabel';

/**
 * 后端 2026-11-26 把 `stage` 从「中英混用的自由文本」拆成
 * `stage`（稳定枚举）+ `stageText`（中文，可含动态内容）。
 * 这里锁住两条规则：stageText 优先；排队/完成/取消不重复显示。
 */

describe('taskStageLabel · stageText 优先', () => {
  it('有 stageText 时直接用（含动态内容）', () => {
    expect(taskStageLabel({ stage: 'generate', stageText: '已完成 P2-G09' })).toBe('已完成 P2-G09');
  });

  it('A/B 臂与裁决的文案来自后端', () => {
    expect(taskStageLabel({ stage: 'ab_baseline', stageText: '臂A（基线，不注入）' })).toBe('臂A（基线，不注入）');
    expect(taskStageLabel({ stage: 'ab_decide', stageText: '裁决：adopt' })).toBe('裁决：adopt');
  });

  it('stageText 为 null 时按枚举兜底（极老数据）', () => {
    expect(taskStageLabel({ stage: 'generate', stageText: null })).toBe('生成中');
    expect(taskStageLabel({ stage: 'render', stageText: null })).toBe('渲染烟测中');
    expect(taskStageLabel({ stage: 'ab_candidate', stageText: null })).toBe('臂B：候选');
  });
});

describe('taskStageLabel · 与状态标签同义的阶段不重复显示', () => {
  it('queued / done / cancelled 返回空串（即使后端给了 stageText）', () => {
    expect(taskStageLabel({ stage: 'queued', stageText: null })).toBe('');
    expect(taskStageLabel({ stage: 'done', stageText: '完成' })).toBe('');
    expect(taskStageLabel({ stage: 'cancelled', stageText: '已取消' })).toBe('');
  });
});

describe('taskStageLabel · 边界', () => {
  it('stage 为 null（认不出的枚举）且无 stageText 时返回空串，不编造文案', () => {
    expect(taskStageLabel({ stage: null, stageText: null })).toBe('');
  });

  it('传入 null 返回空串', () => {
    expect(taskStageLabel(null)).toBe('');
  });
});

describe('stageTextCoversCase · 避免用例 id 画两遍', () => {
  it('stageText 已含 id 时返回 true（后端「渲染 P2-G07」这种形态）', () => {
    expect(stageTextCoversCase('渲染 P2-G07', 'P2-G07')).toBe(true);
    expect(stageTextCoversCase('已完成 P2-G09', 'P2-G09')).toBe(true);
  });

  it('stageText 是纯阶段词时返回 false（仍需单独画 id）', () => {
    expect(stageTextCoversCase('生成中', 'P2-G07')).toBe(false);
  });

  it('没有 stageText 或没有 currentCase 时返回 false', () => {
    expect(stageTextCoversCase('', 'P2-G07')).toBe(false);
    expect(stageTextCoversCase('渲染 P2-G07', null)).toBe(false);
  });
});
