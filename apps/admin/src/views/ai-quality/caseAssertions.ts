/**
 * 用例断言的分组 / 计数 / 门槛统计。
 *
 * 纯模块（不 import `@/api`、不 import Vue）：测试侧 `@/*` 指向 editor，
 * 引了类型就会把 editor 依赖拖进 `typecheck:tests`。
 */

/** 只要这些字段就能算，结构类型收窄，AiEvalApi.EvalCaseExpect 也满足 */
export interface AssertionSource {
  requiredTypes?: string[];
  forbiddenTypes?: string[];
  requiredApis?: Array<{ urlContains?: string }>;
  requiredDataSources?: string[];
  requiredDicts?: string[];
  requiredVariables?: string[];
  requiredMetrics?: string[];
  requiredFields?: string[];
  requiredSeriesTypes?: string[];
  forbiddenSeriesTypes?: string[];
  minDataCards?: number;
  maxDataCards?: number;
  minSelectOptions?: number;
  maxChartGrids?: number;
  maxErrors?: number;
  maxWarnings?: number;
  mustApply?: boolean;
  mustValidate?: boolean;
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
    { key: 'forbiddenTypes', label: '禁止出现', values: listOf(source.forbiddenTypes) },
    {
      key: 'requiredApis',
      label: '必须调用的接口',
      values: (source.requiredApis ?? []).map((api) => api?.urlContains ?? '').filter(Boolean),
    },
    { key: 'requiredDataSources', label: '必须绑定的数据源', values: listOf(source.requiredDataSources) },
    { key: 'requiredDicts', label: '必须绑定的字典', values: listOf(source.requiredDicts) },
    { key: 'requiredVariables', label: '必须声明的变量', values: listOf(source.requiredVariables) },
    { key: 'requiredMetrics', label: '必须出现的指标', values: listOf(source.requiredMetrics) },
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
  if (source.minDataCards !== undefined) limits.push({ label: '指标卡最少', value: String(source.minDataCards) });
  if (source.maxDataCards !== undefined) limits.push({ label: '指标卡最多', value: String(source.maxDataCards) });
  if (source.minSelectOptions !== undefined)
    limits.push({ label: '筛选选项最少', value: String(source.minSelectOptions) });
  if (source.maxChartGrids !== undefined) limits.push({ label: '图表网格上限', value: String(source.maxChartGrids) });
  if (source.maxErrors !== undefined) limits.push({ label: '错误数上限', value: String(source.maxErrors) });
  if (source.maxWarnings !== undefined) limits.push({ label: '告警数上限', value: String(source.maxWarnings) });
  if (source.mustValidate !== undefined)
    limits.push({ label: '必须通过校验', value: source.mustValidate ? '是' : '否' });
  if (source.mustApply !== undefined) limits.push({ label: '必须可应用', value: source.mustApply ? '是' : '否' });
  return limits;
}

/** 断言总数：让「这条用例有多严格」一眼可比 */
export function countAssertions(source: AssertionSource): number {
  const listCount = expectGroups(source).reduce((sum, group) => sum + group.values.length, 0);
  return listCount + expectLimits(source).length;
}
