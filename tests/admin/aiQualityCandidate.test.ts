import { describe, expect, it } from 'vitest';
import type { Candidate, CandidateExpect } from '../../apps/admin/src/api/modules/aiCandidates';
import {
  RETIRED_EXPECT_KEYS,
  blankAcceptDraft,
  buildAcceptPayload,
  deriveName,
  expectEntries,
  expectValueText,
  hasComparableDraft,
  keptAssertionCount,
  magnitudeText,
  retiredKeysOf,
  typeDiffOf,
  validateAccept,
} from '../../apps/admin/src/views/ai-quality/candidate';

/**
 * 候选审核的展示与提交口径。每条都对应一个会让人误解或误提交的边界：
 * 嵌套断言值的可读化、退役键（假断言）、手搭页没有可比的 AI 初稿、删掉的断言不能留在载荷里。
 */

const candidateOf = (patch: Partial<Candidate> = {}): Candidate => ({
  id: 'c1',
  prompt: '  做一个营收明细查询页，支持按月筛选并导出  ',
  diffSummary: '人补上了 DataCard',
  expect: {},
  expectNotes: {},
  needsConfirm: [],
  gaps: [],
  aiTypes: [],
  finalTypes: [],
  magnitude: 0,
  status: 'candidate',
  sampleId: null,
  pageId: null,
  caseId: null,
  name: '',
  category: '',
  createdAt: null,
  decidedAt: null,
  rejectReason: null,
  ...patch,
});

describe('expectValueText', () => {
  it('数组按顿号连接，空值被丢掉', () => {
    expect(expectValueText(['DataCard', 'TablePro', ''])).toBe('DataCard、TablePro');
  });

  it('嵌套数组是等价组，读作「出现其一即可」', () => {
    expect(expectValueText([['LineChart', 'ColumnChart'], 'TablePro'])).toBe('(LineChart / ColumnChart)、TablePro');
  });

  it('childRules 这类对象写成「父 → 子」', () => {
    expect(expectValueText({ parentType: 'Tabs', childType: 'Tab' })).toBe('Tabs → Tab');
  });

  it('普通对象逐键展开，嵌套值继续递归', () => {
    expect(expectValueText({ a: [1, 2] })).toBe('a: 1、2');
  });

  it('null / undefined 与布尔 / 数字原样成串', () => {
    expect(expectValueText(null)).toBe('');
    expect(expectValueText(undefined)).toBe('');
    expect(expectValueText(true)).toBe('true');
    expect(expectValueText(3)).toBe('3');
  });
});

describe('expectEntries', () => {
  it('退役键不列出来，但值仍留在原对象里', () => {
    const expectObject: CandidateExpect = { maxErrors: 0, capabilities: ['x'] };
    const entries = expectEntries(expectObject, [], {});
    expect(entries.map((entry) => entry.key)).toEqual(['maxErrors']);
  });

  it('值转成空串的断言被丢弃（否则会渲染成一条没有内容的检查项）', () => {
    const entries = expectEntries({ requiredApis: [] }, [], {});
    expect(entries).toEqual([]);
  });

  it('认不出的键原样显示键名，并带上 needsConfirm 与 note', () => {
    const entries = expectEntries({ unknownKey: 'v', minDataCards: 2 }, ['minDataCards'], {
      minDataCards: '一屏至少两张',
    });
    expect(entries[0]).toMatchObject({ key: 'unknownKey', label: 'unknownKey', note: '' });
    expect(entries[1]).toEqual({
      key: 'minDataCards',
      label: '指标卡最少',
      value: '2',
      note: '一屏至少两张',
      needsConfirm: true,
    });
  });

  it('保留后端给的键序', () => {
    const entries = expectEntries({ forbiddenTypes: ['X'], maxErrors: 1 }, [], {});
    expect(entries.map((entry) => entry.key)).toEqual(['forbiddenTypes', 'maxErrors']);
  });
});

describe('retiredKeysOf', () => {
  it('只报真出现过的退役键', () => {
    expect(retiredKeysOf({ maxErrors: 0 })).toEqual([]);
    expect(retiredKeysOf({ maxErrors: 0, maxWarnings: 2, capabilities: [] })).toEqual(['capabilities', 'maxWarnings']);
  });

  it('退役清单与展示过滤用的是同一份', () => {
    const keys = retiredKeysOf(Object.fromEntries(RETIRED_EXPECT_KEYS.map((key) => [key, 1])));
    expect(keys).toEqual(RETIRED_EXPECT_KEYS);
  });
});

describe('typeDiffOf', () => {
  it('手搭页没有 AI 初稿时不能编造「人加了 X」', () => {
    expect(hasComparableDraft([])).toBe(false);
    expect(hasComparableDraft(['DataCard'])).toBe(true);
  });

  it('added 按最终版顺序，removed 按 AI 初稿顺序且去重', () => {
    expect(typeDiffOf(['TablePro', 'PieChart', 'PieChart'], ['TablePro', 'DataCard'])).toEqual({
      added: ['DataCard'],
      removed: ['PieChart'],
    });
  });

  it('最终版重复的组件不会重复进 added', () => {
    expect(typeDiffOf([], ['DataCard', 'DataCard']).added).toEqual(['DataCard', 'DataCard']);
  });
});

describe('magnitudeText', () => {
  it('按 1 与 4 分档，0 与非法值说「无改动」', () => {
    expect(magnitudeText(0)).toBe('无改动');
    expect(magnitudeText(Number.NaN)).toBe('无改动');
    expect(magnitudeText(-1)).toBe('无改动');
    expect(magnitudeText(0.4)).toBe('轻微（0.40）');
    expect(magnitudeText(1)).toBe('中等（1.0）');
    expect(magnitudeText(4)).toBe('较大（4.0）');
  });
});

describe('validateAccept', () => {
  it('题名与分类都要非空白', () => {
    expect(validateAccept('', '明细查询')).toContain('题名');
    expect(validateAccept('营收明细', '   ')).toContain('分类');
    expect(validateAccept('营收明细', '明细查询')).toBeNull();
  });
});

describe('deriveName', () => {
  it('压平空白后取前 24 字并加省略号', () => {
    const longPrompt = '做一个营收  明细查询页，支持按月筛选并导出，还要能按区域下钻看明细数据';
    const name = deriveName(longPrompt);
    expect(name).toBe(`${'做一个营收 明细查询页，支持按月筛选并导出，还要能按区'.slice(0, 24)}…`);
    expect(name).not.toContain('  ');
  });

  it('短需求原文原样作题名，不加省略号', () => {
    expect(deriveName(' 营收明细 ')).toBe('营收明细');
  });
});

describe('blankAcceptDraft', () => {
  it('题名缺省取需求原文，分类缺省为空，落当前生效版', () => {
    const draft = blankAcceptDraft(candidateOf(), 'v3');
    expect(draft.name).toBe('做一个营收明细查询页，支持按月筛选并导出');
    expect(draft.category).toBe('');
    expect(draft.setVersion).toBe('v3');
    expect(draft.removedKeys).toEqual([]);
  });

  it('候选自带题名 / 分类时优先用它', () => {
    const draft = blankAcceptDraft(candidateOf({ name: '营收-明细', category: '明细查询' }));
    expect(draft.name).toBe('营收-明细');
    expect(draft.category).toBe('明细查询');
    expect(draft.setVersion).toBe('');
  });

  it('expect 与 expectNotes 是副本，改草稿不影响候选', () => {
    const candidate = candidateOf({ expect: { maxErrors: 0 }, expectNotes: { maxErrors: '别崩' } });
    const draft = blankAcceptDraft(candidate);
    draft.expect.maxErrors = 5;
    draft.expectNotes.maxErrors = '改了';
    expect(candidate.expect.maxErrors).toBe(0);
    expect(candidate.expectNotes.maxErrors).toBe('别崩');
  });
});

describe('buildAcceptPayload', () => {
  it('删掉的断言既不进 expect 也不进 removeKeys 之外的字段', () => {
    const payload = buildAcceptPayload({
      name: ' 营收明细 ',
      category: ' 明细查询 ',
      setVersion: '',
      removedKeys: ['requiredApis'],
      expect: { requiredApis: ['/a'], maxErrors: 0 },
      expectNotes: { requiredApis: '', maxErrors: ' 别崩 ' },
    });
    expect(payload).toEqual({
      name: '营收明细',
      category: '明细查询',
      removeKeys: ['requiredApis'],
      expect: { maxErrors: 0 },
      expectNotes: { maxErrors: '别崩' },
    });
  });

  it('没有删除、没有值、没有备注时这些键整体缺省（后端按「缺省 = 不动」处理）', () => {
    const payload = buildAcceptPayload({
      name: 'n',
      category: 'c',
      setVersion: '',
      removedKeys: [],
      expect: {},
      expectNotes: { maxErrors: '   ' },
    });
    expect(payload).toEqual({ name: 'n', category: 'c' });
  });

  it('指定 setVersion 时只发它，不发空串', () => {
    const base = { name: 'n', category: 'c', removedKeys: [], expect: {}, expectNotes: {} };
    expect(buildAcceptPayload({ ...base, setVersion: 'v4' }).setVersion).toBe('v4');
    expect(buildAcceptPayload({ ...base, setVersion: '' })).not.toHaveProperty('setVersion');
  });
});

describe('keptAssertionCount', () => {
  it('只算真正会收进题库的断言：扣掉删掉的与退役键', () => {
    const count = keptAssertionCount({
      name: 'n',
      category: 'c',
      setVersion: '',
      removedKeys: ['maxErrors'],
      expect: { maxErrors: 0, minDataCards: 2, capabilities: [] },
      expectNotes: {},
    });
    expect(count).toBe(1);
  });
});
