/**
 * Agent 结果的展示描述：按 `result.kind` 选渲染方式，产出卡片行 + 可应用草稿的校验结论。
 * 纯函数，便于单测；视图只负责排版。
 */

import type { AgentResult, AgentSchemaDraft, AgentSchemaDiff, AgentStep } from '@free-code/ai/agent';
import {
  countSchemaElements,
  extractAgentDiff,
  extractAgentSchema,
  isPageSchemaLike,
  resolvePageSchema,
} from '@free-code/ai/agent';

export interface ResultRow {
  label: string;
  value: string;
}

export interface AgentResultDisplay {
  kind: AgentResult['kind'];
  title: string;
  rows: ResultRow[];
  /** search 结果的引用列表 */
  citations: AgentCitation[];
  /** plan 的风险 / 待确认问题（原文，供折叠展示） */
  notes: string[];
  /** page_draft 且结构完整时才可应用 */
  canApply: boolean;
  applyBlockedReason: string;
  /** 生成运行的按钮文案；查询类运行是「载入」而不是「应用」 */
  applyLabel: string;
  /** 草稿被摊平时的原始形状，用于排错（page / root / node） */
  schemaShape: string;
}

const KIND_TITLES: Record<AgentResult['kind'], string> = {
  page_draft: '页面草稿',
  page_modify: '页面修改',
  plan: '页面规划',
  search: '知识检索',
  components: '组件目录',
  metrics: '指标定义',
  page: '页面查询',
  noop: '执行结果',
};

function countLabel(count: number | undefined, unit: string): string | undefined {
  return count === undefined ? undefined : `${count} ${unit}`;
}

/** 引用条目（文档 §23）：`snippet` 是命中正文，`headingPath` 是章节路径 */
export interface AgentCitation {
  title: string;
  reason?: string;
  snippet?: string;
  headingPath?: string;
  documentId?: string;
}

function toCitations(artifacts: Record<string, unknown>): AgentCitation[] {
  const raw = artifacts.citations;
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      const record = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
      const pick = (keys: string[]) =>
        keys.map((key) => record[key]).find((value) => typeof value === 'string' && value.trim()) as string | undefined;
      const title = pick(['documentTitle', 'documentName', 'title', 'documentId']);
      const chunkLabel = record.chunkId === undefined || record.chunkId === null ? '' : `切块 ${record.chunkId}`;
      const reason = pick(['reason']);
      const snippet = pick(['snippet']);
      const headingPath = pick(['headingPath']);
      const documentId = pick(['documentId']);
      return {
        title: title || chunkLabel || '未命名片段',
        ...(reason ? { reason } : {}),
        ...(snippet ? { snippet } : {}),
        ...(headingPath ? { headingPath } : {}),
        ...(documentId ? { documentId } : {}),
      };
    })
    .slice(0, 8);
}

/** 校验结果是 `{ errors: [{ code, message }], warnings: [...] }`，只取人能读的 message */
function collectIssueMessages(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (typeof item === 'string') return item.trim();
      const record = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
      return typeof record.message === 'string' ? record.message.trim() : '';
    })
    .filter(Boolean)
    .slice(0, 6);
}

function collectNotes(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
}

function buildPageRows(result: AgentResult, schema: Record<string, unknown> | null): ResultRow[] {
  const rows: ResultRow[] = [];
  const summary = result.summary;
  if (summary.pageName) rows.push({ label: '页面', value: summary.pageName });
  // 组件数必须递归数 schema：后端的 topLevelElementCount 是顶层数量（通常 1），拿它当组件数会显示成「1 个组件」
  const count = countLabel(schema ? countSchemaElements(schema) : undefined, '个组件');
  if (count) rows.push({ label: '组件', value: count });
  const blocks = blockLabel(summary.blockCount, summary.blockNames);
  if (blocks) rows.push({ label: '区块', value: blocks });
  /**
   * 结构校验：两种 kind 都会下发（`page_draft` 与 `page_modify` 走同一个校验器）。
   * `validated` 缺省 = 本次未开启校验，既不是「通过」也不是「未通过」，一行都不显示。
   */
  if (summary.validated !== undefined) {
    rows.push({ label: '结构校验', value: summary.validated ? '通过' : '未通过' });
  }
  if (summary.errorCount !== undefined) {
    rows.push({ label: '错误 / 警告', value: `${summary.errorCount} / ${summary.warningCount ?? 0}` });
  }
  if (schema) {
    const apiCount = Object.keys(
      (schema.apis && typeof schema.apis === 'object' ? schema.apis : {}) as Record<string, unknown>,
    ).length;
    const variableCount = Array.isArray(schema.variables) ? schema.variables.length : 0;
    rows.push({ label: '接口 / 变量', value: `${apiCount} / ${variableCount}` });
  }
  return rows;
}

function buildPlanRows(result: AgentResult): ResultRow[] {
  const rows: ResultRow[] = [];
  const { confidence, sectionCount, citationCount, openQuestionCount, riskCount } = result.summary;
  if (confidence) rows.push({ label: '置信度', value: confidence });
  const sections = countLabel(sectionCount, '个章节');
  if (sections) rows.push({ label: '章节', value: sections });
  if (citationCount !== undefined) rows.push({ label: '引用', value: `${citationCount} 条` });
  if (openQuestionCount !== undefined || riskCount !== undefined) {
    rows.push({ label: '待确认 / 风险', value: `${openQuestionCount ?? 0} / ${riskCount ?? 0}` });
  }
  return rows;
}

function buildSearchRows(result: AgentResult, citations: number): ResultRow[] {
  const rows: ResultRow[] = [];
  const { total, returned, citationCount } = result.summary;
  if (total !== undefined) rows.push({ label: '命中', value: `${total} 条` });
  if (returned !== undefined) rows.push({ label: '返回', value: `${returned} 条` });
  if (citationCount !== undefined) rows.push({ label: '引用', value: `${citationCount} 条` });
  else if (citations) rows.push({ label: '引用', value: `${citations} 条` });
  return rows;
}

/** 区块文案：名字短且不多时直接列出来（比「4 个」更能说明生成了什么），否则只给数量 */
function blockLabel(count?: number, names?: string[]): string {
  if (!count) return '';
  const list = (names ?? []).filter(Boolean);
  const joined = list.join('、');
  if (list.length && list.length <= 4 && joined.length <= 42) return joined;
  return `${count} 个`;
}

/** 修改差异按「新增 / 修改 / 删除」计数；都为空时不占一行 */
function buildDiffRows(diff: AgentSchemaDiff | null): ResultRow[] {
  if (!diff) return [];
  const parts: string[] = [];
  if (diff.added.length) parts.push(`+${diff.added.length}`);
  if (diff.modified.length) parts.push(`~${diff.modified.length}`);
  if (diff.removed.length) parts.push(`-${diff.removed.length}`);
  return parts.length ? [{ label: '改动', value: parts.join(' / ') }] : [];
}

function buildCollectionRows(artifacts: Record<string, unknown>, key: string): ResultRow[] {
  const list = artifacts[key];
  return Array.isArray(list) ? [{ label: '条目', value: `${list.length} 条` }] : [];
}

function buildRows(result: AgentResult, schema: Record<string, unknown> | null, citationCount: number): ResultRow[] {
  switch (result.kind) {
    case 'page_draft':
    case 'page_modify':
      return [...buildPageRows(result, schema), ...buildDiffRows(extractAgentDiff(result))];
    case 'plan':
      return buildPlanRows(result);
    case 'search':
      return buildSearchRows(result, citationCount);
    case 'components':
      return buildCollectionRows(result.artifacts, 'components');
    case 'metrics':
      return buildCollectionRows(result.artifacts, 'metrics');
    case 'page':
      return buildCollectionRows(result.artifacts, 'page');
    default:
      return [];
  }
}

/** 产出页面结构的工具：生成与修改都算（修改走 modify_page 快速路径） */
const PAGE_PRODUCING_TOOLS = new Set(['generate_page', 'modify_page']);

/** 只做查询、没有生成动作的运行：结果可以看，但不能当成「新生成的草稿」 */
function isReadOnlyRun(steps: AgentStep[]): boolean {
  if (!steps.length) return false;
  return steps.every((step) => !PAGE_PRODUCING_TOOLS.has(step.tool));
}

function hasGenerateStep(steps: AgentStep[]): boolean {
  return steps.some((step) => PAGE_PRODUCING_TOOLS.has(step.tool) && step.status !== 'failed');
}

export function describeAgentResult(result: AgentResult | null, steps: AgentStep[] = []): AgentResultDisplay | null {
  if (!result) return null;
  const schemaRaw = result.artifacts.schema;
  const schema = isPageSchemaLike(schemaRaw) ? schemaRaw : null;
  const citations = result.kind === 'search' ? toCitations(result.artifacts) : [];
  const draft: AgentSchemaDraft | null = extractAgentSchema(result);
  const plan = (
    result.artifacts.plan && typeof result.artifacts.plan === 'object' ? result.artifacts.plan : {}
  ) as Record<string, unknown>;
  const validation = (
    result.artifacts.validation && typeof result.artifacts.validation === 'object' ? result.artifacts.validation : {}
  ) as Record<string, unknown>;

  const notes: string[] = [];
  if (result.kind === 'page_draft' || result.kind === 'page_modify') {
    notes.push(...collectIssueMessages(validation.errors), ...collectIssueMessages(validation.warnings));
    // 校验关闭时后端连 validated / 计数 / validation 一起缺省，这里如实说「没校验」，不能说「未通过」
    if (result.summary.validated === undefined && !Object.keys(validation).length) {
      notes.push('本次运行未开启结构校验，字段与结构请人工确认');
    }
  }
  if (result.kind === 'plan') {
    notes.push(...collectNotes(plan.risks), ...collectNotes(plan.openQuestions));
  }
  // 检索降级说明必须展示：它说明本次规划里的字段名有没有文档支撑（文档 §23）
  notes.push(...(result.summary.warnings ?? []));

  const rows = buildRows(result, schema, citations.length);

  const title = result.summary.title || KIND_TITLES[result.kind] || '执行结果';
  const canApply = !!draft;
  const readOnly = isReadOnlyRun(steps);
  let applyBlockedReason = '';
  if ((result.kind === 'page_draft' || result.kind === 'page_modify') && !draft) {
    applyBlockedReason = readOnly
      ? '这次运行只做了查询（get_page / 知识检索 / 组件与指标清单），没有生成页面草稿，无法应用到画布'
      : '没有识别到可渲染的页面结构：既不是 elements 数组，也不是 root 包裹或单个根节点。展开「原始结果」核对 result.artifacts.schema';
  } else if (result.kind === 'page') {
    applyBlockedReason = '这是查询已有页面的结果，不是本次生成的草稿，不能直接应用到画布';
  }

  return {
    kind: result.kind,
    title,
    rows,
    citations,
    notes,
    canApply,
    applyBlockedReason,
    applyLabel: hasGenerateStep(steps) || !steps.length ? '应用到画布' : '载入到画布',
    // 摊平后 draft.shape 恒为 page，原始形状以 artifacts.schemaShape 为准
    schemaShape:
      (typeof result.artifacts.schemaShape === 'string' && result.artifacts.schemaShape) || draft?.shape || '',
  };
}

export interface AgentOutlineNode {
  id: string;
  type: string;
  name: string;
  /** 缩进层级，1 = 顶层 */
  depth: number;
  /** 所属具名插槽；undefined = 默认内容 */
  slot?: string;
}

function outlineNameOf(entry: unknown, id: string, type: string): string {
  const record = (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>;
  const name = typeof record.name === 'string' ? record.name.trim() : '';
  return name || type || id;
}

/**
 * 组件树大纲：只给「组件数 / 校验」看不出到底生成了什么，
 * 这里把结构摊成缩进列表（限制条数），比让用户翻原始 JSON 直接得多。
 */
export function buildSchemaOutline(schema: Record<string, unknown> | null, maxNodes = 60): AgentOutlineNode[] {
  if (!schema) return [];
  const elementsMap = (
    schema.elementsMap && typeof schema.elementsMap === 'object' ? schema.elementsMap : {}
  ) as Record<string, unknown>;
  const outline: AgentOutlineNode[] = [];

  const walk = (list: unknown, depth: number, slot?: string) => {
    if (!Array.isArray(list) || outline.length >= maxNodes) return;
    list.forEach((node) => {
      if (outline.length >= maxNodes) return;
      if (!node || typeof node !== 'object') return;
      const record = node as Record<string, unknown>;
      const id = record.id === undefined || record.id === null ? '' : String(record.id);
      if (!id) return;
      const entry = elementsMap[id];
      const type =
        (entry && typeof entry === 'object' && typeof (entry as Record<string, unknown>).type === 'string'
          ? String((entry as Record<string, unknown>).type)
          : '') || (typeof record.type === 'string' ? record.type : '');
      outline.push({ id, type, name: outlineNameOf(entry || record, id, type), depth, ...(slot ? { slot } : {}) });
      walk(record.elements, depth + 1, slot);
      if (Array.isArray(record.slots)) {
        record.slots.forEach((item) => {
          const slotRecord = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
          const slotName = typeof slotRecord.name === 'string' ? slotRecord.name : '';
          walk(slotRecord.elements, depth + 1, slotName || undefined);
        });
      }
    });
  };

  walk(schema.elements, 1);
  return outline;
}
