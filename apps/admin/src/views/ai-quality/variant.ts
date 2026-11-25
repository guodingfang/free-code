/**
 * 本模块只做纯展示换算，**不 import `@/api`**：
 * 测试侧 `@/*` 指向 editor，会把整条 editor 依赖拖进 `typecheck:tests`。
 * 这里按用到的字段结构化声明。
 */

/** Element Plus Tag 的语义色；本仓没有共享类型，这里按用到的子集声明 */
export type VariantTagType = 'primary' | 'success' | 'warning' | 'info' | 'danger';

export type VariantStatus = 'draft' | 'testing' | 'adopted' | 'rejected' | 'retired';

export interface VariantMetric {
  errorCount: number;
  warningCount: number;
  caseCount: number;
  /** 渲染不可用数：后端 2026-11 起回传，A/B 裁决会参考 */
  invalid?: number;
  /** 生成失败数 */
  failed?: number;
}

export interface VariantMetricSource {
  baselineMetric: VariantMetric | null;
  candidateMetric: VariantMetric | null;
  delta: { errorDelta: number; warningDelta: number } | null;
}

/** 只要这三项就能算出对照行，用结构类型收窄入参，页面传 VariantDetail 也满足 */
export type VariantDetail = VariantMetricSource;

/**
 * 演进变体的展示口径：状态中文 / 配色 / 指标对照。
 *
 * 抽成纯模块（不 import 任何 Vue / 组件）：单测可以直接打这张表与指标换算，
 * 不必挂载页面。配色按文档 §5.1 的建议：draft 灰 / testing 蓝 / adopted 绿 / rejected 红 / retired 灰。
 */

export const VARIANT_STATUS_LABEL: Record<VariantStatus, string> = {
  draft: '草稿',
  testing: '测试中',
  adopted: '已采纳',
  rejected: '已淘汰',
  retired: '已下架',
};

export const VARIANT_STATUS_TAG: Record<VariantStatus, VariantTagType> = {
  draft: 'info',
  testing: 'primary',
  adopted: 'success',
  rejected: 'danger',
  retired: 'info',
};

/** 状态含义：adopted 会真的进入后续生成的提示词，界面上必须能一眼看出 */
export const VARIANT_STATUS_HINT: Record<VariantStatus, string> = {
  draft: '刚提出，还没测',
  testing: 'A/B 进行中或已记录数据',
  adopted: '会注入后续生成',
  rejected: '未通过，行为保持基线',
  retired: '曾采纳，现停用',
};

export const VARIANT_STATUS_OPTIONS = (Object.keys(VARIANT_STATUS_LABEL) as VariantStatus[]).map((value) => ({
  value,
  label: VARIANT_STATUS_LABEL[value],
}));

export interface VariantMetricRow {
  key: string;
  label: string;
  baseline: string;
  candidate: string;
  delta: string;
}

const formatNumber = (value: number | undefined | null) =>
  value == null ? '—' : Number.isInteger(value) ? String(value) : String(Math.round(value * 100) / 100);

/**
 * 指标对照行：只列两边都有值的项。
 *
 * 后端的 `baselineMetric` / `candidateMetric` / `delta` 是 JSON 字符串（已在 api 边界解析）。
 * 解析失败时 `detail.baselineMetric` 为 null，这里返回空数组，由调用方显示降级提示——
 * 不能把 `{"errorCount":0}` 这种原文当文本渲染。
 */
export function variantMetricRows(detail: VariantMetricSource | null): VariantMetricRow[] {
  if (!detail?.baselineMetric || !detail.candidateMetric) return [];
  const baseline = detail.baselineMetric;
  const candidate = detail.candidateMetric;
  const delta = detail.delta;
  const rows: VariantMetricRow[] = [
    {
      key: 'errorCount',
      label: '校验错误',
      baseline: formatNumber(baseline.errorCount),
      candidate: formatNumber(candidate.errorCount),
      delta: formatNumber(delta?.errorDelta),
    },
    {
      key: 'warningCount',
      label: '告警',
      baseline: formatNumber(baseline.warningCount),
      candidate: formatNumber(candidate.warningCount),
      delta: formatNumber(delta?.warningDelta),
    },
    {
      key: 'caseCount',
      label: '用例数',
      baseline: formatNumber(baseline.caseCount),
      candidate: formatNumber(candidate.caseCount),
      delta: formatNumber(candidate.caseCount - baseline.caseCount),
    },
  ];
  // 「渲染不可用 / 生成失败」是裁决依据之一，缺了会出现「告警数变好却被淘汰」的疑问
  if (baseline.invalid !== undefined || candidate.invalid !== undefined) {
    rows.push({
      key: 'invalid',
      label: '渲染不可用',
      baseline: formatNumber(baseline.invalid),
      candidate: formatNumber(candidate.invalid),
      delta: formatNumber((candidate.invalid ?? 0) - (baseline.invalid ?? 0)),
    });
  }
  if (baseline.failed !== undefined || candidate.failed !== undefined) {
    rows.push({
      key: 'failed',
      label: '生成失败',
      baseline: formatNumber(baseline.failed),
      candidate: formatNumber(candidate.failed),
      delta: formatNumber((candidate.failed ?? 0) - (baseline.failed ?? 0)),
    });
  }
  return rows;
}

/**
 * 一句话结论。裁决规则由后端固定：
 * `errorDelta = baseline.errorCount - candidate.errorCount`（正数 = 候选更好），
 * `warningDelta` 同理；任一项变差或提升未达阈值就淘汰。
 */
/**
 * A/B 结论与当前状态是否矛盾。
 *
 * 后端会自动裁决，但人工「直接采纳」可以覆盖它 —— 于是会出现
 * 「状态=已采纳，而指标结论=应淘汰」。不说明白，用户会以为数据错了。
 */
export function variantDecisionConflict(
  status: VariantStatus,
  delta: { errorDelta: number; warningDelta: number } | null,
): string {
  if (!delta) return '';
  const rejected = delta.errorDelta < 0 || delta.warningDelta < 0 || (delta.errorDelta < 1 && delta.warningDelta < 1);
  if (status === 'adopted' && rejected) return 'A/B 结论是淘汰，当前是人工采纳（会注入生产生成）';
  if (status === 'rejected' && !rejected) return 'A/B 结论是候选更好，当前是人工淘汰';
  return '';
}

export function variantDeltaText(delta: { errorDelta: number; warningDelta: number } | null): string {
  if (!delta) return '—';
  const { errorDelta, warningDelta } = delta;
  if (errorDelta < 0 || warningDelta < 0) return '至少一项变差，按规则应淘汰';
  if (errorDelta >= 1 || warningDelta >= 1) {
    return `候选更好（错误 ${errorDelta > 0 ? `-${errorDelta}` : '不变'}，告警 ${warningDelta > 0 ? `-${warningDelta}` : '不变'}）`;
  }
  return '提升未达阈值，按规则应淘汰';
}
