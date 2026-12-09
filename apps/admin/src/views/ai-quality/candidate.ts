import type { Candidate, CandidateExpect } from '../../api/modules/aiCandidates';

/**
 * 候选审核的展示口径。
 *
 * 纯模块（不 import `@/api`、不 import Vue），单测可直接引。
 *
 * 三条规则（见后端对接文档 §1.2）：
 * 1. 审核弹窗必须同时给出 `prompt` / `diffSummary` + 组件对比 / `expect` + `expectNotes` / `needsConfirm` + `gaps`；
 * 2. `needsConfirm` 是**数量类**断言 —— 观测到 ≠ 要求，默认勾成「不收」；
 * 3. `gaps` 必须展示，它是「派生没做成」的部分，不显示人会以为漏了。
 */

/** 断言的键 → 中文名；认不出的键原样显示 */
export const EXPECT_KEY_LABEL: Record<string, string> = {
  maxErrors: '错误数上限',
  forbidInventedApis: '禁止编造接口',
  requiredTypes: '必须有组件',
  requiredAnyTypes: '必须出现其中任一组件',
  forbiddenTypes: '禁止出现组件',
  childRules: '父子结构规则',
  minDataCards: '指标卡最少',
  maxDataCards: '指标卡最多',
  minTableColumns: '表格列最少',
  maxTableColumns: '表格列最多',
  maxChartGrids: '图表网格上限',
  minAnyTypeCount: '任一类型最少个数',
  maxAnyTypeCount: '任一类型最多个数',
  requiredApis: '必须调用的接口',
  requiredDataSources: '必须绑定的数据源',
  requiredDicts: '必须绑定的字典',
  requiredVariables: '必须声明的变量',
  requiredFields: '必须出现的字段',
  requiredSeriesTypes: '必须有的图表类型',
  forbiddenSeriesTypes: '禁止的图表类型',
};

/** 已退役的键：写了不报错，但**不产生任何检查项**（等于假断言），必须显性提示 */
export const RETIRED_EXPECT_KEYS = ['capabilities', 'minSelectOptions', 'requiredStyleKeys', 'maxWarnings'];

export interface ExpectEntry {
  key: string;
  label: string;
  /** 断言值的可读形式 */
  value: string;
  /** 这条断言为什么这么要求（后端 `expectNotes[key]`） */
  note: string;
  /** 需人确认（数量类：观测到 ≠ 要求） */
  needsConfirm: boolean;
}

/**
 * 值 → 可读文本。
 *
 * 三种形状要区别对待（后端派生出来的值不是扁平数组）：
 * - 普通数组 → 「A、B」；
 * - 嵌套数组（`requiredAnyTypes` 的**等价组**）→「A / B」，表示「出现其中任一即可」；
 * - 对象（`childRules` 的 `{parentType, childType}`）→「父 → 子」。
 */
export function expectValueText(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (Array.isArray(value)) {
    return value
      .map((item) => {
        // 等价组：一维数组里套数组
        if (Array.isArray(item)) {
          const group = item
            .map((one) => String(one))
            .filter(Boolean)
            .join(' / ');
          return group ? `(${group})` : '';
        }
        return item && typeof item === 'object' ? expectValueText(item) : String(item);
      })
      .filter(Boolean)
      .join('、');
  }
  if (typeof value === 'object') {
    const source = value as Record<string, unknown>;
    // childRules：父子结构写成「父 → 子」，比 `parentType: X，childType: Y` 好读
    if ('parentType' in source && 'childType' in source) {
      return `${String(source.parentType)} → ${String(source.childType)}`;
    }
    return Object.entries(source)
      .map(([key, item]) => `${key}: ${expectValueText(item)}`)
      .join('，');
  }
  return String(value);
}

/**
 * 断言逐条列出（按 `expectNotes` 有值的优先，再按后端键序）。
 * 退役键不混进来：它们不产生检查项，混进来会让人以为在测。
 */
export function expectEntries(
  expect: CandidateExpect,
  needsConfirm: string[],
  notes: Record<string, string>,
): ExpectEntry[] {
  const confirmSet = new Set(needsConfirm);
  return Object.entries(expect)
    .filter(([key]) => !RETIRED_EXPECT_KEYS.includes(key))
    .map(([key, value]) => ({
      key,
      label: EXPECT_KEY_LABEL[key] ?? key,
      value: expectValueText(value),
      note: notes[key] ?? '',
      needsConfirm: confirmSet.has(key),
    }))
    .filter((entry) => entry.value !== '');
}

/** 候选里残留的退役键：必须提示「这几条不会真的检查」 */
export function retiredKeysOf(expect: CandidateExpect): string[] {
  return RETIRED_EXPECT_KEYS.filter((key) => expect[key] !== undefined);
}

/** 组件差异：人加了什么、删了什么 */
export interface TypeDiff {
  added: string[];
  removed: string[];
}

/**
 * 手搭页没有 AI 初稿：`aiTypes` 为空，此时把最终版组件说成「人加了 X」是假的 ——
 * 根本没有可比对象。调用方要用它决定文案，而不是直接展示 added。
 */
export function hasComparableDraft(aiTypes: string[]): boolean {
  return aiTypes.length > 0;
}

export function typeDiffOf(aiTypes: string[], finalTypes: string[]): TypeDiff {
  const ai = new Set(aiTypes);
  const final = new Set(finalTypes);
  return {
    added: finalTypes.filter((type) => !ai.has(type)),
    // 保持原顺序去重，读起来才像「AI 初稿里的顺序」
    removed: [...ai].filter((type) => !final.has(type)),
  };
}

/** 改动规模：数字本身没意义，给一句可比的话 */
export function magnitudeText(magnitude: number): string {
  if (!Number.isFinite(magnitude) || magnitude <= 0) return '无改动';
  if (magnitude < 1) return `轻微（${magnitude.toFixed(2)}）`;
  if (magnitude < 4) return `中等（${magnitude.toFixed(1)}）`;
  return `较大（${magnitude.toFixed(1)}）`;
}

export const CANDIDATE_STATUS_LABEL: Record<string, string> = {
  observed: '已观察（未成候选）',
  candidate: '待审核',
  accepted: '已收进题库',
  rejected: '已拒绝',
};

/** 提交校验：题库条目必须有名字与需求原文 */
export function validateAccept(name: string, category: string): string | null {
  if (!name.trim()) return '请填题名（题库里靠它区分）';
  if (!category.trim()) return '请填分类（如「明细查询」）';
  return null;
}

export interface AcceptDraft {
  name: string;
  category: string;
  /** 收进哪一版题库；'' = 当前生效版 */
  setVersion: string;
  /** 被删掉的键（不认可的断言） */
  removedKeys: string[];
  /** 改过值的键 */
  expect: CandidateExpect;
  /** 新补 / 改写的 why */
  expectNotes: Record<string, string>;
}

export function blankAcceptDraft(candidate: Candidate, activeVersion = ''): AcceptDraft {
  return {
    name: candidate.name || deriveName(candidate.prompt),
    category: candidate.category || '',
    // 默认落当前生效版；要攒下一版时人在弹框里改
    setVersion: activeVersion,
    removedKeys: [],
    expect: { ...candidate.expect },
    expectNotes: { ...candidate.expectNotes },
  };
}

/** 题名缺省取需求原文前 24 字：题库里至少能读出是哪一题 */
export function deriveName(prompt: string): string {
  const text = prompt.trim().replace(/\s+/g, ' ');
  return text.length > 24 ? `${text.slice(0, 24)}…` : text;
}

/** 把草稿转成接口载荷：删掉的键从 expect 里去掉，别让后端以为要保留 */
export function buildAcceptPayload(draft: AcceptDraft): {
  name: string;
  category: string;
  setVersion?: string;
  removeKeys?: string[];
  expect?: CandidateExpect;
  expectNotes?: Record<string, string>;
} {
  const removed = new Set(draft.removedKeys);
  const expect: CandidateExpect = {};
  Object.entries(draft.expect).forEach(([key, value]) => {
    if (removed.has(key)) return;
    expect[key] = value;
  });
  const notes: Record<string, string> = {};
  Object.entries(draft.expectNotes).forEach(([key, value]) => {
    if (removed.has(key)) return;
    const text = (value ?? '').trim();
    if (text) notes[key] = text;
  });
  return {
    name: draft.name.trim(),
    category: draft.category.trim(),
    ...(draft.setVersion ? { setVersion: draft.setVersion } : {}),
    ...(removed.size ? { removeKeys: [...removed] } : {}),
    ...(Object.keys(expect).length ? { expect } : {}),
    ...(Object.keys(notes).length ? { expectNotes: notes } : {}),
  };
}

/** 已勾选「不要」的断言数：按钮上给出「将收进 N 条断言」 */
export function keptAssertionCount(draft: AcceptDraft): number {
  const removed = new Set(draft.removedKeys);
  return Object.keys(draft.expect).filter((key) => !removed.has(key) && !RETIRED_EXPECT_KEYS.includes(key)).length;
}
