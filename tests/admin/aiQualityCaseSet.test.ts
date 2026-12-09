import { describe, expect, it } from 'vitest';
import { isSameRunDay, toRunLabel, toRunTimeLabel } from '../../apps/admin/src/views/ai-quality/runLabel';
import {
  countAssertions,
  expectGroups,
  expectLimits,
  retiredKeysOf,
} from '../../apps/admin/src/views/ai-quality/caseAssertions';

/**
 * x 轴标签重叠的根因：老实现靠 `generatedAt` 取日期，入库前的 run 该字段为 null，
 * 于是回落到完整 runId（`2026-11-21-145746`），8 个标签必然挤在一起。
 */
describe('趋势图 x 轴标签', () => {
  it('从 runId 拆出日期与时分，不依赖 generatedAt', () => {
    expect(toRunLabel({ runId: '2026-11-21-145746' })).toBe('11-21 14:57');
  });

  it('同一天多次运行时只显示时分（8 个点的常见场景）', () => {
    expect(toRunLabel({ runId: '2026-11-21-084845' }, true)).toBe('08:48');
  });

  it('格式对不上时原样返回，不猜后端写法', () => {
    expect(toRunLabel({ runId: 'run-3' })).toBe('run-3');
    expect(toRunLabel({ runId: '' })).toBe('');
    expect(toRunLabel({})).toBe('');
  });

  it('时间片不足 6 位（脏数据）也原样返回', () => {
    expect(toRunLabel({ runId: '2026-11-21-123' })).toBe('2026-11-21-123');
  });

  it('isSameRunDay：全同一天判 true，跨天判 false', () => {
    expect(isSameRunDay([{ runId: '2026-11-21-145746' }, { runId: '2026-11-21-151217' }])).toBe(true);
    expect(isSameRunDay([{ runId: '2026-11-21-145746' }, { runId: '2026-11-22-090000' }])).toBe(false);
  });

  it('isSameRunDay：单点 / 空列表的边界', () => {
    expect(isSameRunDay([{ runId: '2026-11-21-145746' }])).toBe(true);
    expect(isSameRunDay([])).toBe(false);
  });
});

describe('用例断言统计', () => {
  const expect0 = {
    requiredTypes: ['PageContainer', 'SearchForm', 'DataCard'],
    forbiddenTypes: ['Button'],
    requiredApis: [{ urlContains: '/a/sum' }, { urlContains: '/a/details' }],
    requiredVariables: ['searchParams'],
    maxErrors: 0,
    forbidInventedApis: true,
  };

  it('分组只留有内容项，并按语义命名', () => {
    const groups = expectGroups(expect0);
    expect(groups.map((group) => group.key)).toEqual([
      'requiredTypes',
      'forbiddenTypes',
      'requiredApis',
      'requiredVariables',
    ]);
    expect(groups.find((group) => group.key === 'requiredApis')?.values).toEqual(['/a/sum', '/a/details']);
  });

  it('空数组字段不产生空分组', () => {
    expect(expectGroups({ requiredTypes: [], forbiddenTypes: [] })).toEqual([]);
  });

  it('requiredApis 里缺 urlContains 的条目被丢掉', () => {
    const groups = expectGroups({ requiredApis: [{ urlContains: '' }, { urlContains: '/x' }] });
    expect(groups[0].values).toEqual(['/x']);
  });

  it('数值门槛：0 是有效门槛，只有 undefined 才算没配', () => {
    const limits = expectLimits({ maxErrors: 0, minTableColumns: undefined, maxChartGrids: 2 });
    expect(limits).toEqual([
      { label: '错误数上限', value: '0' },
      { label: '图表网格上限', value: '2' },
    ]);
  });

  it('新版键都认：requiredAnyTypes / childRules 进分组，列数与任一类型进门槛', () => {
    expect(expectGroups({ requiredAnyTypes: ['ChartPro', 'TablePro'], childRules: ['Form>Input'] })).toEqual([
      { key: 'requiredAnyTypes', label: '必须出现其中任一', values: ['ChartPro', 'TablePro'] },
      { key: 'childRules', label: '父子结构规则', values: ['Form>Input'] },
    ]);
    expect(expectLimits({ minTableColumns: 4, maxTableColumns: 8, minAnyTypeCount: 1, maxAnyTypeCount: 3 })).toEqual([
      { label: '表格列最少', value: '4' },
      { label: '表格列最多', value: '8' },
      { label: '任一类型最少', value: '1' },
      { label: '任一类型最多', value: '3' },
    ]);
  });

  it('断言总数 = 列表项 + 门槛项', () => {
    // 3 + 1 + 2 + 1 = 7 个列表项，+ 2 个门槛（maxErrors / forbidInventedApis）
    expect(countAssertions(expect0)).toBe(9);
  });

  it('退役键被单独挑出来：它们不产生检查项，不能算进断言数', () => {
    const source = { requiredTypes: ['Card'], capabilities: ['kpi'], maxWarnings: 0, mustApply: true };
    expect(retiredKeysOf(source)).toEqual(['capabilities', 'maxWarnings', 'mustApply']);
    // 断言数只按权威键算，退役键不算
    expect(countAssertions({ requiredTypes: ['Card'] })).toBe(1);
    expect(countAssertions({ capabilities: ['kpi'], maxWarnings: 0 } as any)).toBe(0);
  });

  it('空断言算 0，不抛错', () => {
    expect(countAssertions({})).toBe(0);
  });
});

describe('基线生成时间格式化', () => {
  it('ISO 时间戳转成本地 yyyy-MM-dd HH:mm，不再把 T/Z 糊到页面上', () => {
    const text = toRunTimeLabel('2026-11-23T00:48:45.115Z');
    expect(text).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
  });

  it('后端原来的「空格分隔」格式原样保留到分钟', () => {
    expect(toRunTimeLabel('2026-11-21 15:00:15')).toBe('2026-11-21 15:00');
  });

  it('空值 / 非法值不抛错', () => {
    expect(toRunTimeLabel(null)).toBe('');
    expect(toRunTimeLabel('')).toBe('');
    expect(toRunTimeLabel('not-a-date')).toBe('not-a-date');
  });
});
