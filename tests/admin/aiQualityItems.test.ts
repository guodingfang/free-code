import { describe, expect, it } from 'vitest';
import type { Item } from '../../apps/admin/src/api/modules/aiItems';
import { toItem, toPreviewTarget } from '../../apps/admin/src/api/modules/aiItems';
import {
  ITEM_VERDICT_MIN_SAMPLES,
  buildItemPayload,
  formatItemDelta,
  isItemEditable,
  itemEvidenceText,
  itemRetiredText,
  itemVerdictDetail,
  itemVerdictText,
  validateItemForm,
  blankItemForm,
  itemIntentGroup,
  itemIntentLabel,
} from '../../apps/admin/src/views/ai-quality/items';

/**
 * 自成长台账的归一化与展示口径。每条都对应一个会误导人的反直觉点：
 * 字符串计数、空正文、未知来源、负 delta、unmeasurable。
 */

const itemOf = (patch: Partial<Item> = {}): Item => ({
  id: 'i1',
  dedupKey: '',
  type: 'RULE',
  kind: 'UNKNOWN_PROP',
  source: 'auto-metric',
  status: 'active',
  title: '',
  text: '不要写未声明的属性',
  note: '',
  layers: ['act'],
  appliesTo: [],
  whenKeywords: [],
  component: null,
  propPath: null,
  evidence: null,
  evidenceCount: 0,
  evidenceDays: 0,
  targetCodes: [],
  targetDimension: null,
  effectNote: null,
  injectionCount: 0,
  lastInjectedAt: null,
  baselineRate: null,
  effectRate: null,
  effectSamples: 0,
  effectDelta: null,
  verdict: 'unknown',
  verdictAt: null,
  effectiveStreak: 0,
  canActivate: true,
  cannotActivateReason: null,
  history: [],
  revivedCount: 0,
  lastRevivedAt: null,
  lastRevivedBy: null,
  decidedBy: '',
  createdAt: null,
  activatedAt: null,
  retiredAt: null,
  retiredReason: null,
  version: 1,
  ...patch,
});

describe('toItem · 归一化', () => {
  it('缺 id 返回 null（不产生无法裁决的空行）', () => {
    expect(toItem({ text: 'x' })).toBeNull();
    expect(toItem(null)).toBeNull();
  });

  it('字符串型计数转数值（Long 序列化）', () => {
    const item = toItem({ id: 'i1', injectionCount: '12', effectSamples: '7', evidenceCount: '3' });
    expect(item?.injectionCount).toBe(12);
    expect(item?.effectSamples).toBe(7);
    expect(item?.evidenceCount).toBe(3);
  });

  it('未知来源归 null：不能被当成 manual（会给出可编辑/自动生效的错觉）', () => {
    const item = toItem({ id: 'i1', source: 'machine-learning', status: 'active', text: 'x' });
    expect(item?.source).toBeNull();
    expect(isItemEditable(item!)).toBe(false);
  });

  it('未知 verdict 归 unknown，不编造 effective', () => {
    expect(toItem({ id: 'i1', verdict: 'great' })?.verdict).toBe('unknown');
  });

  it('未知注入层直接丢掉（不渲染没定义的徽标）', () => {
    expect(toItem({ id: 'i1', layers: ['act', 'unknown'] })?.layers).toEqual(['act']);
  });

  it('evidence.samples 是对象时压成可读文本，避免渲染 [object Object]', () => {
    const item = toItem({ id: 'i1', evidence: { samples: [{ check: 'hasDataSource' }] } });
    expect(item?.evidence?.samples[0]).toContain('hasDataSource');
  });

  it('证据缺失时保留 item 级计数（evidence 整块可缺省）', () => {
    const item = toItem({ id: 'i1', evidenceCount: 3, evidenceDays: 2 })!;
    expect(itemEvidenceText(item)).toBe('证据 3 次 / 2 天');
  });
});

describe('生命周期字段（第二轮：允许恢复）', () => {
  it('canActivate / cannotActivateReason / revivedCount / history 都要归一', () => {
    const item = toItem({
      id: 'i1',
      canActivate: false,
      cannotActivateReason: '已固化进系统提示（graduated），启用会与 system.md 重复注入',
      revivedCount: '2',
      lastRevivedBy: 'admin',
      history: [{ event: 'revived', at: '2026-12-01 10:00:00', by: 'admin', reason: '机器误判' }],
    })!;
    expect(item.canActivate).toBe(false);
    expect(item.cannotActivateReason).toContain('graduated');
    expect(item.revivedCount).toBe(2);
    expect(item.lastRevivedBy).toBe('admin');
    expect(item.history).toHaveLength(1);
    expect(item.history[0].event).toBe('revived');
  });

  it('history 缺省 / 非数组时给空数组，不产生 undefined.map', () => {
    expect(toItem({ id: 'i1' })?.history).toEqual([]);
    expect(toItem({ id: 'i1', history: 'oops' })?.history).toEqual([]);
  });

  it('canActivate 只认布尔 true（缺字段时按钮保持不可点，宁可保守）', () => {
    expect(toItem({ id: 'i1', canActivate: true })?.canActivate).toBe(true);
    expect(toItem({ id: 'i1', canActivate: 'true' })?.canActivate).toBe(false);
  });
});

describe('预览 · 逐闸门（第二轮）', () => {
  it('闸门按后端给的实际注入顺序保留，第一个没过的就是答案', () => {
    const target = toPreviewTarget({
      id: 'i1',
      injected: false,
      gates: [
        { name: 'active', passed: true, detail: '生效中' },
        { name: 'layer', passed: false, detail: '投递层是 [act]，不含 plan' },
        { name: 'selected', passed: false, detail: '前面有闸门没过' },
      ],
    })!;
    expect(target.injected).toBe(false);
    expect(target.gates.map((gate) => gate.name)).toEqual(['active', 'layer', 'selected']);
    expect(target.gates.find((gate) => !gate.passed)?.detail).toContain('不含 plan');
  });

  it('没传 itemId 时 target 是 null，不是空对象', () => {
    expect(toPreviewTarget(null)).toBeNull();
    expect(toPreviewTarget(undefined)).toBeNull();
  });

  it('injected 只认布尔 true', () => {
    expect(toPreviewTarget({ injected: 'true' })?.injected).toBe(false);
  });
});

describe('效果判定文案', () => {
  it('delta 负数表示变好，直接显示成 -50.0pt（不是「改善 -50%」）', () => {
    expect(formatItemDelta(-0.5)).toBe('-50.0pt');
    expect(formatItemDelta(0.032)).toBe('+3.2pt');
    expect(formatItemDelta(null)).toBe('—');

    const effective = itemOf({ verdict: 'effective', effectDelta: -0.5 });
    expect(itemVerdictText(effective)).toBe('有效 Δ-50.0pt');
  });

  it('pending 显示窗口样本数（N/30），没有样本时不编数字', () => {
    expect(itemVerdictText(itemOf({ verdict: 'pending', effectSamples: 12 }))).toBe(
      `观察中（12/${ITEM_VERDICT_MIN_SAMPLES} 样本）`,
    );
    expect(itemVerdictText(itemOf({ verdict: 'pending', effectSamples: 0 }))).toBe('观察中');
  });

  it('unmeasurable 是「不可度量」，绝不能落成观察中', () => {
    const item = itemOf({ verdict: 'unmeasurable', effectNote: '需求类断言在线上没有对应错误码' });
    expect(itemVerdictText(item)).toBe('不可度量');
    expect(itemVerdictDetail(item)).toBe('需求类断言在线上没有对应错误码');
  });

  it('injectionCount 与 effectSamples 分开说，不相加', () => {
    const item = itemOf({ verdict: 'pending', injectionCount: 500, effectSamples: 40 });
    expect(itemVerdictDetail(item)).toContain('500');
    expect(itemVerdictDetail(item)).toContain('40');
  });

  it('已停用原因按枚举翻译；认不出时原样显示', () => {
    expect(itemRetiredText(itemOf({ retiredReason: 'effect-regression' }))).toBe('效果回退，系统自动停用');
    expect(itemRetiredText(itemOf({ retiredReason: 'something-new' }))).toBe('something-new');
  });
});

describe('可编辑性与表单校验', () => {
  it('只有 manual 项与 pending 项可编辑', () => {
    expect(isItemEditable(itemOf({ source: 'manual', status: 'active' }))).toBe(true);
    expect(isItemEditable(itemOf({ source: 'auto-eval', status: 'pending' }))).toBe(true);
    expect(isItemEditable(itemOf({ source: 'auto-metric', status: 'active' }))).toBe(false);
  });

  it('空正文与超长都要拦在后端之前（后端会回 1001）', () => {
    expect(validateItemForm(blankItemForm('REQUIREMENT'))).toBe('正文不能为空');
    // 上限是硬上限 2000：≤200 与 >200 只是长度档不同，都能存
    expect(validateItemForm({ ...blankItemForm('REQUIREMENT'), text: 'x'.repeat(200) })).toBeNull();
    expect(validateItemForm({ ...blankItemForm('UNKNOWN_PROP'), text: 'x'.repeat(201) })).toBeNull();
    expect(validateItemForm({ ...blankItemForm('REQUIREMENT'), text: 'x'.repeat(2001) })).toContain('上限 2000');
  });

  it('至少一个注入层', () => {
    expect(validateItemForm({ ...blankItemForm('REQUIREMENT'), text: 'x', layers: [] })).toBe('至少选择一个注入层');
  });

  it('默认注入层按语义给：缺陷进 act，要求进 plan + act', () => {
    expect(blankItemForm('UNKNOWN_PROP').layers).toEqual(['act']);
    expect(blankItemForm('REQUIREMENT').layers).toEqual(['plan', 'act']);
  });

  it('提交体传 kind、不传 type（长度档由后端按正文推导）', () => {
    const payload = buildItemPayload({
      ...blankItemForm('DATA_BINDING'),
      text: 'x'.repeat(250),
    });
    expect(payload.kind).toBe('DATA_BINDING');
    expect('type' in payload).toBe(false);
  });

  it('语义分组：七个缺陷 kind 都算平台缺陷，其余算额外要求', () => {
    for (const kind of [
      'PROP_TYPE',
      'UNKNOWN_PROP',
      'UNKNOWN_DICT',
      'CHILD_TYPE',
      'SCHEMA_SHAPE',
      'ELEMENT_ID',
      'DATA_BINDING',
    ]) {
      expect(itemIntentGroup(kind)).toBe('defect');
      expect(itemIntentLabel(kind)).toBe('平台缺陷');
    }
    expect(itemIntentGroup('REQUIREMENT')).toBe('requirement');
    expect(itemIntentLabel('EVAL_CHECK')).toBe('额外要求');
    expect(itemIntentLabel('SOMETHING_NEW')).toBe('额外要求');
  });

  it('提交时空字段不发给后端（缺省让后端取正文前 40 字 / 不限定组件）', () => {
    const payload = buildItemPayload({
      ...blankItemForm('REQUIREMENT'),
      title: '  ',
      text: '  - 必须绑定数据来源  ',
      component: ' ',
      whenKeywords: [' 分页 ', ''],
      note: '',
    });
    expect(payload.text).toBe('- 必须绑定数据来源');
    expect(payload.title).toBeUndefined();
    expect(payload.component).toBeUndefined();
    expect(payload.whenKeywords).toEqual(['分页']);
    // 空的可选字段必须省略：显式发 [] 会被当成「限定为空」而永远不注入
    expect(payload.appliesTo).toBeUndefined();
    expect(payload.targetCodes).toBeUndefined();
    expect(payload.note).toBeUndefined();
  });
});
