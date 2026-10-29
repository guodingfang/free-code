import type { AiStreamDone } from '../stream/types';
import { extractJsonRecord, isPlainRecord, pickText } from '../json';
import type {
  IssueCounts,
  IssueSeverity,
  PageHealth,
  PageIssue,
  PageMetrics,
  RuntimeSelfCheckReport,
} from '@free-code/page-inspector';
import type { AiDraftParseResult } from './types';

const SEVERITY_RANK: Record<IssueSeverity, number> = { error: 0, warning: 1, info: 2 };
const MAX_ISSUES = 60;
const MAX_FINDINGS = 24;
const MAX_FAILED_REQUESTS = 20;
const MAX_TITLE = 80;
const MAX_DETAIL = 240;
const MAX_TEXT = 400;
const MAX_SUMMARY = 1200;

const METRIC_KEYS: Array<keyof PageMetrics> = [
  'elementCount',
  'maxDepth',
  'formItemCount',
  'tableCount',
  'chartCount',
  'apiCount',
  'autoLoadApiCount',
  'variableCount',
  'dictCount',
  'customElementCount',
  'schemaSizeLabel',
];

const RULES = [
  '只输出 JSON，不要输出 Markdown 代码围栏或额外说明。',
  'findings 每项为 { issueId, severity, title, cause, fix }；issueId 必须原样取自输入 issues，不要编造。',
  '一个检查项只输出一条 finding；多条时按严重程度排序，error 在前。',
  'cause 说明「为什么这个页面会出现该问题」，要点名具体的组件、接口或变量。',
  'fix 必须是可执行的步骤：说清在哪个面板改哪个字段、改成什么；不要泛泛而谈。',
  '只针对输入中的问题，不要臆造页面里不存在的组件、接口或变量。',
  'summary 用 2–4 句话概括整体情况与修复顺序，不要逐条重复 findings。',
  '全部使用简体中文。',
];

const OUTPUT_EXAMPLE = {
  summary: '页面结构完整，错误集中在接口配置，建议先补齐地址再处理未绑定数据。',
  findings: [
    {
      issueId: 'api-missing-url:api_1',
      severity: 'error',
      title: '接口未配置地址',
      cause: '设备列表接口的源类型是「接口」，但请求地址为空，运行时请求会直接失败。',
      fix: '打开「接口配置」中的设备列表，在「基础」页签填写请求地址（如 /device/page），保存后重新运行自检确认。',
    },
  ],
};

export interface DiagnoseFinding {
  issueId?: string;
  elementId?: string;
  elementName?: string;
  severity: IssueSeverity;
  title: string;
  cause: string;
  fix: string;
}

export interface DiagnoseDraft {
  summary: string;
  findings: DiagnoseFinding[];
}

export interface DiagnoseContextInput {
  pageName?: string;
  moduleName?: string;
  health?: PageHealth;
  issueCounts?: IssueCounts;
  metrics?: PageMetrics | null;
  issues: PageIssue[];
  runtime?: RuntimeSelfCheckReport | null;
}

function clip(value: string, max = MAX_TEXT): string {
  return value.length > max ? `${value.slice(0, max)}…` : value;
}

function textOf(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  return clip(value.trim(), max);
}

function severityOf(value: unknown, fallback: IssueSeverity): IssueSeverity {
  return value === 'error' || value === 'warning' || value === 'info' ? value : fallback;
}

function projectIssue(issue: PageIssue): Record<string, unknown> {
  return {
    issueId: issue.id,
    severity: issue.severity,
    category: issue.category,
    title: clip(issue.title, MAX_TITLE),
    detail: clip(issue.detail, MAX_DETAIL),
    ...(issue.elementId
      ? { elementId: issue.elementId, elementName: issue.elementName, elementType: issue.elementType }
      : {}),
  };
}

function pickMetrics(metrics: PageMetrics): Record<string, unknown> {
  const projected: Record<string, unknown> = {};
  METRIC_KEYS.forEach((key) => {
    const value = metrics[key];
    if (value !== undefined && value !== null) projected[key] = value;
  });
  return projected;
}

/** 诊断请求的 context：问题清单为主，页面规模与运行结果做背景；错误优先并截断 */
export function buildDiagnoseContext(input: DiagnoseContextInput): Record<string, unknown> {
  const sorted = [...input.issues].sort((left, right) => SEVERITY_RANK[left.severity] - SEVERITY_RANK[right.severity]);
  const issues = sorted.slice(0, MAX_ISSUES).map(projectIssue);
  const runtime = input.runtime;

  return {
    diagnoseSchema: {
      version: 1,
      locale: 'zh-CN',
      rules: RULES,
      outputExample: OUTPUT_EXAMPLE,
    },
    page: {
      name: input.pageName || '',
      module: input.moduleName || '',
      ...(input.health ? { health: input.health } : {}),
      ...(input.issueCounts ? { issueCounts: input.issueCounts } : {}),
    },
    ...(input.metrics ? { metrics: pickMetrics(input.metrics) } : {}),
    issues,
    issueTotal: input.issues.length,
    issueTruncated: input.issues.length > issues.length,
    ...(runtime
      ? {
          runtime: {
            env: runtime.environment.env,
            timedOut: runtime.timedOut,
            durationMs: runtime.environment.durationMs,
            issueCounts: runtime.issueCounts,
            requests: runtime.requests
              .filter((request) => request.status === 'failed' || request.status === 'pending')
              .slice(0, MAX_FAILED_REQUESTS)
              .map((request) => ({
                apiId: request.apiId,
                name: clip(request.name, MAX_TITLE),
                status: request.status,
                trigger: request.trigger,
                dataShape: request.dataShape,
                ...(request.message ? { message: clip(request.message, MAX_DETAIL) } : {}),
              })),
          },
        }
      : {}),
  };
}

/** 模型输出一律不可信：issueId 必须能对上检查项，其余字段只做收敛与截断 */
export function normalizeDiagnoseDraft(
  raw: unknown,
  issues: PageIssue[],
  knownElementIds?: Iterable<string>,
): AiDraftParseResult {
  const record = isPlainRecord(raw) ? raw : Array.isArray(raw) ? { findings: raw } : null;
  if (!record) return { value: null, error: 'AI 结果不是 JSON 对象或数组' };

  const rawFindings = [record.findings, record.problems, record.items].find(
    (value) => Array.isArray(value) && value.length,
  ) as unknown[] | undefined;
  const summary = textOf(record.summary, MAX_SUMMARY) || textOf(record.explanation, MAX_SUMMARY);
  if (!rawFindings?.length) {
    if (summary) return { value: { summary, findings: [] } satisfies DiagnoseDraft };
    return { value: null, error: 'AI 结果里没有 findings 列表', warnings: ['仅收到摘要，没有逐项建议'] };
  }

  const issueMap = new Map(issues.map((issue) => [issue.id, issue]));
  const elementIds = knownElementIds ? new Set(knownElementIds) : null;
  const seen = new Set<string>();
  const unknownIssueIds = new Set<string>();
  let duplicates = 0;
  const findings: DiagnoseFinding[] = [];

  rawFindings.slice(0, MAX_FINDINGS * 2).forEach((rawFinding) => {
    if (findings.length >= MAX_FINDINGS || !isPlainRecord(rawFinding)) return;

    const issueId = textOf(rawFinding.issueId ?? rawFinding.id, 200);
    const issue = issueId ? issueMap.get(issueId) : undefined;
    if (issueId && !issue) unknownIssueIds.add(issueId);

    const title = textOf(rawFinding.title, MAX_TITLE) || issue?.title || '';
    const cause = textOf(pickText(rawFinding.cause, rawFinding.reason, rawFinding.analysis), MAX_TEXT);
    const fix = textOf(
      pickText(rawFinding.fix, rawFinding.suggestion, rawFinding.solution, rawFinding.action),
      MAX_TEXT,
    );
    if (!title || (!cause && !fix)) return;

    const dedupeKey = issueId || `${title}|${fix.slice(0, 40)}`;
    if (seen.has(dedupeKey)) {
      duplicates += 1;
      return;
    }
    seen.add(dedupeKey);

    // 定位只认问题自带的组件，或确实存在于页面中的组件，避免把幻觉 id 渲染成「定位」按钮
    const candidateElementId = issue?.elementId || textOf(rawFinding.elementId, 200);
    const elementId =
      candidateElementId && (!elementIds || elementIds.has(candidateElementId)) ? candidateElementId : undefined;

    findings.push({
      severity: severityOf(rawFinding.severity, issue?.severity || 'warning'),
      title,
      cause,
      fix,
      ...(issueId && issue ? { issueId } : {}),
      ...(elementId
        ? {
            elementId,
            ...(issue?.elementId === elementId && issue.elementName ? { elementName: issue.elementName } : {}),
          }
        : {}),
    });
  });

  const warnings: string[] = [];
  if (unknownIssueIds.size) warnings.push(`${unknownIssueIds.size} 条建议没有对应到检查项，已按通用建议展示`);
  if (duplicates) warnings.push(`${duplicates} 条重复建议已忽略`);
  if (!findings.length) {
    return {
      value: null,
      error: summary ? 'AI 只给出了摘要，没有可展示的逐项建议' : 'AI 结果里没有可用建议',
      warnings,
    };
  }

  return { value: { summary, findings } satisfies DiagnoseDraft, warnings };
}

/** 优先结构化 `done.result.schema`，其次正文 JSON；都不成 JSON 时按纯文本摘要兜底 */
export function parseDiagnoseDraft(
  done: AiStreamDone,
  issues: PageIssue[],
  knownElementIds?: Iterable<string>,
): AiDraftParseResult {
  const structured = done.result?.schema;
  if (structured !== undefined && structured !== null) {
    const parsed = normalizeDiagnoseDraft(structured, issues, knownElementIds);
    if (parsed.value) return parsed;
  }

  const text = pickText(done.result?.content, done.content);
  const extracted = extractJsonRecord(text);
  if (extracted) {
    const parsed = normalizeDiagnoseDraft(extracted, issues, knownElementIds);
    if (parsed.value) return parsed;
    return parsed;
  }

  if (!text) return { value: null, error: 'AI 没有返回诊断内容' };
  return {
    value: { summary: clip(text, MAX_SUMMARY), findings: [] } satisfies DiagnoseDraft,
    warnings: ['AI 返回了纯文本，未按问题逐项列出'],
  };
}
