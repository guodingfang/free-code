/**
 * 用例断言的分组 / 计数 / 门槛统计。
 *
 * 纯模块（不 import `@/api`、不 import Vue）：测试侧 `@/*` 指向 editor，
 * 引了类型就会把 editor 依赖拖进 `typecheck:tests`。
 *
 * **只有 20 个键有效**（`GET /cases/keys` 是权威清单）。
 * 已退役的键写了不报错，但**不产生任何检查项** —— 展示层必须把它们挑出来单独提示，
 * 否则一条「看起来有断言、其实什么都没测」的题会一直骗人。
 */

/** 只要这些字段就能算，结构类型收窄，AiEvalApi.EvalCaseExpect 也满足 */
export interface AssertionSource {
  /* usability */
  maxErrors?: number;
  forbidInventedApis?: boolean;
  /* observation */
  requiredTypes?: string[];
  requiredAnyTypes?: string[];
  forbiddenTypes?: string[];
  childRules?: string[];
  requiredApis?: Array<{ urlContains?: string }>;
  requiredDataSources?: string[];
  requiredDicts?: string[];
  requiredVariables?: string[];
  requiredFields?: string[];
  requiredSeriesTypes?: string[];
  forbiddenSeriesTypes?: string[];
  minDataCards?: number;
  maxDataCards?: number;
  minTableColumns?: number;
  maxTableColumns?: number;
  maxChartGrids?: number;
  minAnyTypeCount?: number;
  maxAnyTypeCount?: number;
}

/** 已退役的键：`capabilities` 由 `requiredAnyTypes` 取代，其余不再有对应检查 */
export const RETIRED_EXPECT_KEYS = [
  'capabilities',
  'minSelectOptions',
  'requiredStyleKeys',
  'maxWarnings',
  'mustApply',
  'mustValidate',
  'requiredMetrics',
];

/** 认不出的键（多为已退役）：展示层据此提示「不会真的检查」 */
export function retiredKeysOf(source: Record<string, unknown>): string[] {
  return RETIRED_EXPECT_KEYS.filter((key) => source[key] !== undefined && source[key] !== null);
}

export interface ExpectGroup {
  key: string;
  label: string;
  values: string[];
}

const listOf = (value: string[] | undefined): string[] => (Array.isArray(value) ? value : []);

/**
 * 把一长串 requiredX 拆成有语义的分组，否则读不出重点。
 * 空分组直接丢掉——展示「必须有：0 项」没有信息量。
 */
export function expectGroups(source: AssertionSource): ExpectGroup[] {
  const groups: ExpectGroup[] = [
    { key: 'requiredTypes', label: '必须有组件', values: listOf(source.requiredTypes) },
    { key: 'requiredAnyTypes', label: '必须出现其中任一', values: listOf(source.requiredAnyTypes) },
    { key: 'forbiddenTypes', label: '禁止出现', values: listOf(source.forbiddenTypes) },
    { key: 'childRules', label: '父子结构规则', values: listOf(source.childRules) },
    {
      key: 'requiredApis',
      label: '必须调用的接口',
      values: (source.requiredApis ?? []).map((api) => api?.urlContains ?? '').filter(Boolean),
    },
    { key: 'requiredDataSources', label: '必须绑定的数据源', values: listOf(source.requiredDataSources) },
    { key: 'requiredDicts', label: '必须绑定的字典', values: listOf(source.requiredDicts) },
    { key: 'requiredVariables', label: '必须声明的变量', values: listOf(source.requiredVariables) },
    { key: 'requiredFields', label: '必须出现的字段', values: listOf(source.requiredFields) },
    { key: 'requiredSeriesTypes', label: '必须有的图表类型', values: listOf(source.requiredSeriesTypes) },
    { key: 'forbiddenSeriesTypes', label: '禁止的图表类型', values: listOf(source.forbiddenSeriesTypes) },
  ];
  return groups.filter((group) => group.values.length > 0);
}

export interface ExpectLimit {
  label: string;
  value: string;
}

/** 数值门槛：`0` 是有效门槛（如「错误数上限 0」），只有 undefined 才算没配 */
export function expectLimits(source: AssertionSource): ExpectLimit[] {
  const limits: ExpectLimit[] = [];
  if (source.maxErrors !== undefined) limits.push({ label: '错误数上限', value: String(source.maxErrors) });
  if (source.forbidInventedApis !== undefined)
    limits.push({ label: '禁止编造接口', value: source.forbidInventedApis ? '是' : '否' });
  if (source.minDataCards !== undefined) limits.push({ label: '指标卡最少', value: String(source.minDataCards) });
  if (source.maxDataCards !== undefined) limits.push({ label: '指标卡最多', value: String(source.maxDataCards) });
  if (source.minTableColumns !== undefined) limits.push({ label: '表格列最少', value: String(source.minTableColumns) });
  if (source.maxTableColumns !== undefined) limits.push({ label: '表格列最多', value: String(source.maxTableColumns) });
  if (source.maxChartGrids !== undefined) limits.push({ label: '图表网格上限', value: String(source.maxChartGrids) });
  if (source.minAnyTypeCount !== undefined)
    limits.push({ label: '任一类型最少', value: String(source.minAnyTypeCount) });
  if (source.maxAnyTypeCount !== undefined)
    limits.push({ label: '任一类型最多', value: String(source.maxAnyTypeCount) });
  return limits;
}

/** 断言总数：让「这条用例有多严格」一眼可比 */
export function countAssertions(source: AssertionSource): number {
  const listCount = expectGroups(source).reduce((sum, group) => sum + group.values.length, 0);
  return listCount + expectLimits(source).length;
}
