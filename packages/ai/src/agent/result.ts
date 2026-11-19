/**
 * `run.result` 的契约入口：`{ kind, summary, artifacts }`。
 *
 * kind 是稳定枚举（列表卡片按它选渲染器），summary 是稳定字段（列表只返回这一半），
 * artifacts 随工具变化（详情才返回完整内容）。旧版本直接下发 schema / plan / citations，
 * 这里一并兼容，调用点只认 AgentResult。
 */

export const AGENT_RESULT_KINDS = [
  'page',
  'search',
  'components',
  'metrics',
  'plan',
  'page_draft',
  /** 页面修改快速路径的产物：同样带 schema，外加 diff */
  'page_modify',
  'noop',
] as const;

export type AgentResultKind = (typeof AGENT_RESULT_KINDS)[number];

/** 各 kind 用到的字段并集；缺省表示后端没给 */
/** 后端按 kind 给的稳定摘要字段（见文档 §18）；字段与 kind 同名不同义，按 kind 取用 */
export interface AgentResultSummary {
  title?: string;
  planId?: string;
  /**
   * **顶层** elements 数量（生成的页面通常只有 1 个 PageContainer）。
   * 真实结构看 `blockCount` / `blockNames`；总组件数请用 `countSchemaElements(schema)`。
   * 原名 `elementCount`，2026-11-17 改名且历史数据已全量迁移，**不需要回退兼容**。
   */
  topLevelElementCount?: number;
  /** page_draft / page_modify */
  pageName?: string;
  blockCount?: number;
  blockNames?: string[];
  /**
   * 校验三元态：`true` 通过 / `false` 未通过 / **`undefined` = 本次未开启校验**。
   * 后端在校验关闭时会连同 `errorCount` / `warningCount` / `artifacts.validation` 一起缺省，
   * 所以「缺省」不能当成「未通过」，也不能把计数补成 0。
   */
  validated?: boolean;
  errorCount?: number;
  warningCount?: number;
  /** 仅 page_modify */
  diffCount?: number;
  /** 检索类：命中总数 / 实际返回 / 是否回退全库 */
  total?: number;
  returned?: number;
  fallback?: boolean;
  /** plan */
  confidence?: string;
  sectionCount?: number;
  citationCount?: number;
  openQuestionCount?: number;
  riskCount?: number;
  /** page */
  pageId?: string;
  version?: number;
  /**
   * 知识检索降级说明（文档 §23）：命中 0 条回退全库、无文档依据、检索不可用。
   * **必须展示**——它说明本次规划里的字段名有没有文档支撑。
   */
  warnings?: string[];
}

export interface AgentResult {
  kind: AgentResultKind;
  summary: AgentResultSummary;
  artifacts: Record<string, unknown>;
  /** 契约外的原始值：未知形状、灰度期的旧数据都留在这里排查 */
  raw: unknown;
}

/** 后端页面结构的三种包装形状；摊平后画布只关心 elements + elementsMap */
export type AgentSchemaShape = 'page' | 'root' | 'node';

/** 页面修改的结构化差异：`artifacts.diff` */
export interface AgentSchemaDiffEntry {
  id: string;
  type: string;
  name: string;
}

export interface AgentSchemaDiff {
  added: AgentSchemaDiffEntry[];
  removed: AgentSchemaDiffEntry[];
  modified: AgentSchemaDiffEntry[];
}

/** 应用 Agent 草稿时真正用得上的部分；page_draft / page_modify 都能取到 */
export interface AgentSchemaDraft {
  elements: unknown[];
  elementsMap: Record<string, unknown>;
  apis?: Record<string, unknown>;
  variables?: unknown[];
  dicts?: unknown[];
  overlays?: unknown[];
  /** 页面级配置（env / apiPrefix / 拦截器 / 样式等）；草稿没给就不要动现有配置 */
  config?: unknown;
  events?: unknown[];
  styleSetIds?: string[];
  shape: AgentSchemaShape;
}

function toId(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function toText(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const text = value.trim();
  return text || undefined;
}

function toNumber(value: unknown): number | undefined {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function toBoolean(value: unknown): boolean | undefined {
  return typeof value === 'boolean' ? value : undefined;
}

function toTextArray(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const list = value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
  return list.length ? list : undefined;
}

function toArray(value: unknown): unknown[] | undefined {
  return Array.isArray(value) ? value : undefined;
}

/** 组件节点：有 id 且有 type（单个根节点与 elementsMap 条目都长这样） */
function isNodeLike(value: unknown): boolean {
  if (!isRecord(value)) return false;
  const hasId = typeof value.id === 'string' || typeof value.id === 'number';
  const hasType = typeof value.type === 'string' && value.type.trim().length > 0;
  return hasId && hasType;
}

function mergeMaps(...maps: unknown[]): Record<string, unknown> {
  const merged: Record<string, unknown> = {};
  maps.forEach((map) => {
    if (isRecord(map)) Object.assign(merged, map);
  });
  return merged;
}

function buildDraft(
  container: Record<string, unknown>,
  elements: unknown[],
  shape: AgentSchemaShape,
  extraMap?: unknown,
): AgentSchemaDraft {
  const draft: AgentSchemaDraft = {
    elements,
    elementsMap: mergeMaps(container.elementsMap, extraMap),
    shape,
  };
  if (isRecord(container.apis)) draft.apis = container.apis;
  if (Array.isArray(container.variables)) draft.variables = container.variables;
  if (Array.isArray(container.dicts)) draft.dicts = container.dicts;
  if (Array.isArray(container.events)) draft.events = container.events;
  if (Array.isArray(container.overlays)) draft.overlays = container.overlays;
  if (isRecord(container.config)) draft.config = container.config;
  if (Array.isArray(container.styleSetIds)) {
    draft.styleSetIds = container.styleSetIds.map((id) => String(id)).filter(Boolean);
  }
  return draft;
}

/**
 * 把后端各种页面结构收成画布能吃的形状：`elements` 数组 + 扁平 `elementsMap`。
 *
 * 后端至少三种形状：标准页面（顶层 elements 数组）、`{ root: { elements, elementsMap } }`、
 * 单个根节点（`{ id, type, elements }`，没有数组）。画布适配器只认第一种，
 * 单根节点必须在这里摊平成数组，否则 normalizePageData 会当成空页面。
 */
export function resolvePageSchema(value: unknown): AgentSchemaDraft | null {
  if (!isRecord(value)) return null;

  // 单根节点先判：它的 elements 是子节点，当成页面元素会把根节点本身丢掉
  if (isNodeLike(value)) {
    return buildDraft(value, [value], 'node');
  }

  if (Array.isArray(value.elements)) {
    const draft = buildDraft(value, value.elements, 'page');
    // 没有任何可渲染节点时不算草稿：空数组是「生成失败」而不是「空页面」
    return draft.elements.length ? draft : null;
  }

  if (value.root !== undefined) {
    const root = value.root;
    if (Array.isArray(root)) {
      const draft = buildDraft(value, root, 'root');
      return draft.elements.length ? draft : null;
    }
    if (isRecord(root) && Array.isArray(root.elements) && !isNodeLike(root)) {
      const draft = buildDraft(root, root.elements, 'root', value.elementsMap);
      return draft.elements.length ? draft : null;
    }
    if (isRecord(root) && isNodeLike(root)) {
      // 单个根节点：顶层 elements 就是 [root]，它的子节点已经在 root.elements 里
      return buildDraft(root, [root], 'node', value.elementsMap);
    }
  }

  if (isNodeLike(value)) {
    return buildDraft(value, [value], 'node');
  }

  return null;
}

/** 只判真假的版本：在已收窄成 Record 的分支里用谓词会把另一侧收窄成 never */
function looksLikePageSchema(value: unknown): boolean {
  return resolvePageSchema(value) !== null;
}

/** 兼容旧形状：没有 kind 时按内容判断是哪一类结果 */
function inferKind(raw: Record<string, unknown>): AgentResultKind {
  // 有 diff 说明走的是修改快速路径；schema 仍是同一份契约
  if (isRecord(raw.diff) && looksLikePageSchema(raw.schema)) return 'page_modify';
  if (looksLikePageSchema(raw)) return isRecord(raw.diff) ? 'page_modify' : 'page_draft';
  if (looksLikePageSchema(raw.schema) || looksLikePageSchema(raw.pageSchema)) return 'page_draft';
  if (Array.isArray(raw.citations)) return 'search';
  const plan = isRecord(raw.plan) ? raw.plan : raw;
  if (Array.isArray(plan.sections)) return 'plan';
  if (Array.isArray(raw.components)) return 'components';
  if (Array.isArray(raw.metrics)) return 'metrics';
  if (isRecord(raw.page)) return 'page';
  return 'noop';
}

export function isPageSchemaLike(value: unknown): value is Record<string, unknown> {
  return resolvePageSchema(value) !== null;
}

/**
 * 摘要归一：只挑已知字段，避免把整块对象塞进卡片。
 * 会话消息的 `summary` 与 `result.agent.summary` 同源，所以这里导出给 normalize 复用。
 */
export function normalizeSummary(source: unknown, artifacts: Record<string, unknown> = {}): AgentResultSummary {
  const raw = isRecord(source) ? source : {};
  const summary: AgentResultSummary = {
    title: toText(raw.title),
    planId: toText(raw.planId) ?? toText(artifacts.planId),
    pageName: toText(raw.pageName),
    blockCount: toNumber(raw.blockCount),
    blockNames: toTextArray(raw.blockNames),
    validated: toBoolean(raw.validated),
    topLevelElementCount: toNumber(raw.topLevelElementCount),
    errorCount: toNumber(raw.errorCount),
    warningCount: toNumber(raw.warningCount),
    diffCount: toNumber(raw.diffCount),
    total: toNumber(raw.total),
    returned: toNumber(raw.returned),
    fallback: toBoolean(raw.fallback),
    confidence: toText(raw.confidence),
    sectionCount: toNumber(raw.sectionCount),
    citationCount: toNumber(raw.citationCount),
    openQuestionCount: toNumber(raw.openQuestionCount),
    riskCount: toNumber(raw.riskCount),
    pageId: toText(raw.pageId),
    version: toNumber(raw.version),
    warnings: toTextArray(raw.warnings),
  };
  // 不在这里补 topLevelElementCount：它是顶层数量（通常 1），而 countSchemaElements 是递归总数，
  // 两个数写进同一字段会让展示层没法区分
  if (summary.citationCount === undefined) {
    const citations = toArray(artifacts.citations);
    if (citations) summary.citationCount = citations.length;
  }
  Object.keys(summary).forEach((key) => {
    if (summary[key as keyof AgentResultSummary] === undefined) delete summary[key as keyof AgentResultSummary];
  });
  return summary;
}

function toSummary(raw: Record<string, unknown>, artifacts: Record<string, unknown>): AgentResultSummary {
  return normalizeSummary(isRecord(raw.summary) ? raw.summary : {}, artifacts);
}

/**
 * 旧版本把业务字段直接摊在 result 上：按 kind 把 payload 收回 artifacts，
 * 这样上层只按 artifacts.schema / artifacts.plan 取值，不用再分支。
 */
/**
 * `artifacts.schema` 可能是 root 包裹 / 单根节点，统一摊平成画布能吃的形状后再存。
 * 摊平后形状信息只剩 `schemaShape`，提取时就不可能再区分 node/root，故在这里记一次。
 */
function canonicalSchema(value: unknown): { schema: Record<string, unknown>; shape: AgentSchemaShape } | null {
  const draft = resolvePageSchema(value);
  if (!draft) return null;
  const container = isRecord(value) ? value : {};
  const canonical: Record<string, unknown> = { ...container, elements: draft.elements, elementsMap: draft.elementsMap };
  if (draft.apis) canonical.apis = draft.apis;
  if (draft.variables) canonical.variables = draft.variables;
  if (draft.dicts) canonical.dicts = draft.dicts;
  if (draft.overlays) canonical.overlays = draft.overlays;
  delete canonical.root;
  return { schema: canonical, shape: draft.shape };
}

function toArtifacts(raw: Record<string, unknown>, kind: AgentResultKind): Record<string, unknown> {
  const artifacts = isRecord(raw.artifacts) ? { ...raw.artifacts } : {};
  if (kind === 'page_draft' || kind === 'page_modify') {
    // 位置优先级：artifacts.schema 是契约；run.result.schema / 裸 result 是旧形状
    const candidates = [
      artifacts.schema,
      raw.schema,
      raw.pageSchema,
      isRecord(raw.page) ? raw.page.schema : undefined,
      raw,
    ];
    const canonical = candidates
      .map((candidate) => canonicalSchema(candidate))
      .find((value): value is { schema: Record<string, unknown>; shape: AgentSchemaShape } => value !== null);
    if (canonical) {
      artifacts.schema = canonical.schema;
      if (!artifacts.schemaShape) artifacts.schemaShape = canonical.shape;
    }
  }
  if (kind === 'plan' && !artifacts.plan) {
    const plan = isRecord(raw.plan) ? raw.plan : isRecord(raw) && Array.isArray(raw.sections) ? raw : null;
    if (plan) artifacts.plan = plan;
    if (!artifacts.planId) {
      const planId = toText(raw.planId) ?? toText((plan as Record<string, unknown> | null)?.planId);
      if (planId) artifacts.planId = planId;
    }
  }
  if (kind === 'page_modify' && !artifacts.diff && isRecord(raw.diff)) {
    artifacts.diff = raw.diff;
  }
  if (kind === 'search' && !artifacts.citations && Array.isArray(raw.citations)) {
    artifacts.citations = raw.citations;
  }
  if (kind === 'components' && !artifacts.components && Array.isArray(raw.components)) {
    artifacts.components = raw.components;
  }
  if (kind === 'metrics' && !artifacts.metrics && Array.isArray(raw.metrics)) {
    artifacts.metrics = raw.metrics;
  }
  if (kind === 'page' && !artifacts.page && isRecord(raw.page)) {
    artifacts.page = raw.page;
  }
  return artifacts;
}

/** 组件树节点数（含具名插槽），供没有 summary 的旧数据兜底 */
export function countSchemaElements(schema: Record<string, unknown>): number {
  let count = 0;
  const walk = (list: unknown) => {
    if (!Array.isArray(list)) return;
    list.forEach((node) => {
      if (!isRecord(node)) return;
      count += 1;
      walk(node.elements);
      if (Array.isArray(node.slots)) node.slots.forEach((slot) => walk(isRecord(slot) ? slot.elements : undefined));
    });
  };
  walk(schema.elements);
  return count;
}

/**
 * `run.result` 有两个版本：
 * - 新版把契约放在 `result.agent = { kind, summary, artifacts }` 下（旧字段作为兼容并列保留）；
 * - 旧版直接把 kind/summary/artifacts 或裸 schema 摊在 result 上。
 * 这里先按新版取，缺什么再用旧字段补，调用点只认 AgentResult。
 */
export function toAgentResult(raw: unknown): AgentResult | null {
  if (!isRecord(raw)) return null;
  if (!Object.keys(raw).length) return null;

  const container = isRecord(raw.agent) ? raw.agent : raw;
  const declared = toText(container.kind);
  // 推断 kind 时把 artifacts 里的 schema / plan / citations 也放进来：
  // 新版只有 result.agent.artifacts，旧版才把这些字段摊在 result 上
  const inferTarget = {
    ...raw,
    ...container,
    ...(isRecord(container.artifacts) ? container.artifacts : {}),
  };
  const kind =
    declared && (AGENT_RESULT_KINDS as readonly string[]).includes(declared)
      ? (declared as AgentResultKind)
      : inferKind(inferTarget);
  // 兼容字段（result.schema / result.plan / result.citations）与 agent.artifacts 合在一起
  const artifacts = { ...toArtifacts(raw, kind), ...toArtifacts(container, kind) };
  return {
    kind,
    summary: toSummary({ ...raw, ...container }, artifacts),
    artifacts,
    raw,
  };
}

/** 取出可应用到画布的草稿；不是 page_draft 或结构不完整时返回 null */
export function extractAgentSchema(result: AgentResult | null): AgentSchemaDraft | null {
  if (!result) return null;
  return resolvePageSchema(result.artifacts.schema);
}

function toDiffEntries(value: unknown): AgentSchemaDiffEntry[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (!isRecord(item)) return null;
      const id = toId(item.id);
      if (!id) return null;
      return {
        id,
        type: typeof item.type === 'string' ? item.type : '',
        name: typeof item.name === 'string' && item.name ? item.name : id,
      };
    })
    .filter((item): item is AgentSchemaDiffEntry => item !== null);
}

/** 取出修改差异（`artifacts.diff`）；没有 diff 时返回 null */
export function extractAgentDiff(result: AgentResult | null): AgentSchemaDiff | null {
  const diff = result?.artifacts.diff;
  if (!isRecord(diff)) return null;
  const parsed: AgentSchemaDiff = {
    added: toDiffEntries(diff.added),
    removed: toDiffEntries(diff.removed),
    modified: toDiffEntries(diff.modified),
  };
  const count = parsed.added.length + parsed.removed.length + parsed.modified.length;
  return count ? parsed : null;
}
