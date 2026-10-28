/**
 * AI 返回的 PageSchema 与仓库页面模型之间的转换。
 *
 * 出站：把编辑器当前页面投影成可以发给模型的 PageSchema（脱敏 + 裁剪）。
 * 入站：模型可能返回三种形状 —— 仓库原生（轻量树 + 扁平表）、文档风格（map 条目带
 * `children: string[]`）、完整嵌套组件（config + 嵌套 elements/slots）—— 统一归一化成
 * 「轻量树 + 扁平表」，并给出可展示的校验结果与变更摘要。
 *
 * 本文件不依赖 Pinia / 编辑器 store，输入都是普通对象，便于离线验证。
 */
import { cloneDeep } from 'lodash-es';
import type { ApiDefinition, ComItemType, ComponentEntryType, ConfigType, PageConfig } from '@free-code/types';
import type { AiChatDiffEntry, AiChatDiffSummary, AiChatIssue, AiChatValidation } from '@free-code/ai';
import { createAiComponentConfig, getAiComponentName, getAiComponentSlots, isAiComponentType } from './registry';

const DEFAULT_MAX_ELEMENTS = 2000;
const DEFAULT_MAX_DEPTH = 50;

const SECRET_KEY_PATTERN = /(authorization|token|password|secret|api_?key|cookie)/i;
const REDACTED = '***';

function isPlainObject(value: unknown): value is Record<string, any> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/** 稳定序列化：对象键排序后再比较，避免键顺序造成假的「已修改」 */
function stableStringify(value: unknown): string {
  const seen = new WeakSet<object>();
  const walk = (input: unknown): unknown => {
    if (!input || typeof input !== 'object') return input;
    if (seen.has(input as object)) return '[circular]';
    seen.add(input as object);
    if (Array.isArray(input)) return input.map(walk);
    const sorted: Record<string, unknown> = {};
    Object.keys(input as Record<string, unknown>)
      .sort()
      .forEach((key) => {
        sorted[key] = walk((input as Record<string, unknown>)[key]);
      });
    return sorted;
  };
  try {
    return JSON.stringify(walk(value));
  } catch {
    return '';
  }
}

// ---------------------------------------------------------------------------
// 出站投影
// ---------------------------------------------------------------------------

export interface AiPageContextInput {
  pageId?: string;
  pageName?: string;
  config?: Partial<PageConfig>;
  events?: Array<{ name: string; value: string }>;
  apis?: Record<string, ApiDefinition>;
  variables?: Array<{ name?: string; type?: unknown; description?: string }>;
  dicts?: Array<{ dictType?: string; dictTypeName?: string; description?: string }>;
  elements?: ComItemType[];
  elementsMap?: Record<string, ComponentEntryType>;
  [key: string]: unknown;
}

export interface AiPageContextProjection {
  schema: Record<string, unknown>;
  bytes: number;
  exceedsLimit: boolean;
}

const API_OUTBOUND_FIELDS = [
  'id',
  'name',
  'description',
  'sourceType',
  'autoLoad',
  'url',
  'method',
  'contentType',
  'result',
  'tips',
] as const;

/** 深拷贝并把敏感字段替换成 ***（只用于组件 config.props） */
function redactSecrets(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redactSecrets);
  if (!isPlainObject(value)) return value;
  const output: Record<string, unknown> = {};
  Object.keys(value).forEach((key) => {
    if (SECRET_KEY_PATTERN.test(key)) {
      output[key] = REDACTED;
      return;
    }
    output[key] = redactSecrets(value[key]);
  });
  return output;
}

function projectApi(api: Record<string, any>, fallbackId: string): Record<string, unknown> {
  const projected: Record<string, unknown> = {};
  API_OUTBOUND_FIELDS.forEach((key) => {
    if (api[key] !== undefined) projected[key] = cloneDeep(api[key]);
  });
  if (!projected.id) projected.id = fallbackId;
  return projected;
}

function projectConfig(config: Partial<PageConfig> | undefined): Record<string, unknown> {
  const source: Record<string, any> = isPlainObject(config) ? config : {};
  const props: Record<string, any> = isPlainObject(source.props) ? { ...source.props } : {};
  // 页面级拦截器可能带 token / 密钥，且与页面结构无关
  delete props.interceptors;
  const api: Record<string, any> = isPlainObject(source.api) ? source.api : {};
  return {
    props,
    style: cloneDeep(source.style || {}),
    scopeCss: source.scopeCss || '',
    scopeStyle: cloneDeep(source.scopeStyle || {}),
    events: cloneDeep(source.events || []),
    // api.source 是运行时注入的数据，不属于页面结构
    api: { sourceType: api.sourceType ?? 'json', id: api.id ?? '', sourceField: api.sourceField ?? '' },
  };
}

/**
 * 把页面状态投影成发给模型的 PageSchema。
 *
 * 与保存用的 `pageStore.$state` 不同：这里会补 `version`、剥离模块/预览图/样式集，
 * 并对组件 props 里的 token、密码等字段做替换。超限只标记，不在这里拦截。
 */
export function buildAiPageContextSchema(
  page: AiPageContextInput,
  maxContextBytes = 128 * 1024,
): AiPageContextProjection {
  const apis: Record<string, unknown> = {};
  Object.entries(page.apis || {}).forEach(([id, api]) => {
    apis[id] = projectApi(isPlainObject(api) ? api : {}, id);
  });

  const elementsMap: Record<string, unknown> = {};
  Object.entries(page.elementsMap || {}).forEach(([id, entry]) => {
    const source: Record<string, any> = isPlainObject(entry) ? entry : {};
    const sourceConfig: Record<string, any> = isPlainObject(source.config) ? source.config : {};
    elementsMap[id] = {
      ...source,
      config: {
        ...cloneDeep(sourceConfig),
        props: redactSecrets(isPlainObject(sourceConfig.props) ? sourceConfig.props : {}),
      },
    };
  });

  const schema: Record<string, unknown> = {
    version: 1,
    pageId: page.pageId || '',
    pageName: page.pageName || '',
    config: projectConfig(page.config),
    events: cloneDeep(page.events || []),
    apis,
    variables: (page.variables || []).map((variable) => ({
      name: variable.name,
      type: variable.type,
      description: variable.description ?? '',
    })),
    dicts: (page.dicts || []).map((dict) => ({
      dictType: dict.dictType,
      dictTypeName: dict.dictTypeName,
      description: dict.description ?? '',
    })),
    elements: cloneDeep(page.elements || []),
    elementsMap,
  };

  let bytes = 0;
  try {
    bytes = new TextEncoder().encode(JSON.stringify(schema)).length;
  } catch {
    bytes = 0;
  }
  return { schema, bytes, exceedsLimit: bytes > maxContextBytes };
}

// ---------------------------------------------------------------------------
// 入站归一化
// ---------------------------------------------------------------------------

export interface AiPageSchemaContext {
  pageId: string;
  pageName: string;
  currentElements?: ComItemType[];
  currentElementsMap?: Record<string, ComponentEntryType>;
  currentApis?: Record<string, ApiDefinition>;
  maxElements?: number;
  maxDepth?: number;
}

export interface AiPageSchemaResult {
  pageId: string;
  pageName: string;
  elements: ComItemType[];
  elementsMap: Record<string, ComponentEntryType>;
  /** 只包含新增的接口（已存在的 id 保留当前定义，不覆盖、不删除） */
  apis: Record<string, ApiDefinition>;
}

export interface AiPreparedPageSchema {
  /** 有 error 时为 null，应用按钮不可用 */
  schema: AiPageSchemaResult | null;
  validation: AiChatValidation;
  /** 只包含新增的接口；已存在的定义一律保留当前版本 */
  apisToAdd: Record<string, ApiDefinition>;
  /** 预览里展示的「未应用 / 已忽略」说明 */
  ignored: string[];
}

interface NormalizedNode {
  id: string;
  type: string;
  name: string;
  parentId?: string;
  config?: Record<string, any>;
  events?: unknown;
  methods?: unknown;
  api?: unknown;
  childIds: string[];
  slots: Array<{ name: string; childIds: string[] }>;
  /** map / 嵌套对象里的完整声明；tree 只是结构引用 */
  dataKind?: 'map' | 'nested' | 'tree';
  parents: Set<string>;
  isRoot: boolean;
}

interface NormalizeState {
  nodes: Map<string, NormalizedNode>;
  roots: string[];
  errors: AiChatIssue[];
  warnings: AiChatIssue[];
  generated: number;
  /** children 里的字符串引用：等所有条目注册完再解析，避免前向引用被误判为悬空 */
  pendingChildren: Array<{ parentId: string; childId: string }>;
}

function createIssue(level: 'error' | 'warning', code: string, message: string, extra: Partial<AiChatIssue> = {}) {
  return { level, code, message, ...extra } as AiChatIssue;
}

function normalizeId(rawId: unknown, fallbackKey?: string): string {
  if (typeof rawId === 'string' && rawId.trim()) return rawId.trim();
  if (typeof rawId === 'number' && Number.isFinite(rawId)) return String(rawId);
  if (fallbackKey) return fallbackKey;
  return '';
}

function createNode(id: string): NormalizedNode {
  return {
    id,
    type: '',
    name: '',
    childIds: [],
    slots: [],
    parents: new Set(),
    isRoot: false,
  };
}

/** 把节点挂到父级，顺带做「同一元素被多个父级引用」检查 */
function attachParent(state: NormalizeState, node: NormalizedNode, parentId?: string) {
  const key = parentId || '__root__';
  node.parents.add(key);
  if (node.parents.size > 1) {
    const parents = [...node.parents].map((value) => (value === '__root__' ? '页面根级' : value));
    state.errors.push(
      createIssue('error', 'multi_parent', `元素「${node.id}」被多个父级引用：${parents.join('、')}`, {
        elementId: node.id,
      }),
    );
    return;
  }
  if (parentId) node.parentId = parentId;
  else node.isRoot = true;
}

function absorbData(
  state: NormalizeState,
  node: NormalizedNode,
  source: Record<string, any>,
  kind: 'map' | 'nested' | 'tree',
): boolean {
  const sourceHasConfig = isPlainObject(source.config);
  const hasData = sourceHasConfig || Array.isArray(source.events) || isPlainObject(source.api);
  const isDataKind = kind === 'map' || kind === 'nested';

  if (node.dataKind) {
    // 同一个 id 被声明了两次：配置一致视为重复声明（直接忽略），不一致才拦截。
    // 典型来源是 AI 同时给了完整嵌套树和扁平表；两份数据打架时不能猜。
    if (sourceHasConfig && node.config && stableStringify(node.config) !== stableStringify(source.config)) {
      state.errors.push(
        createIssue('error', 'duplicate_id', `元素 id 重复声明且配置不一致：「${node.id}」`, { elementId: node.id }),
      );
      return false;
    }
  } else if (isDataKind || hasData) {
    node.dataKind = kind;
  }

  if (!node.type && typeof source.type === 'string' && source.type) node.type = source.type;
  if (!node.name && (typeof source.name === 'string' || typeof source.name === 'number')) {
    node.name = String(source.name);
  }
  if (sourceHasConfig && !node.config) node.config = source.config;
  if (Array.isArray(source.events) && !node.events) node.events = source.events;
  if (Array.isArray(source.methods) && !node.methods) node.methods = source.methods;
  if (isPlainObject(source.api) && !node.api) node.api = source.api;
  return true;
}

function ensureSlot(node: NormalizedNode, name: string): { name: string; childIds: string[] } {
  let slot = node.slots.find((item) => item.name === name);
  if (!slot) {
    slot = { name, childIds: [] };
    node.slots.push(slot);
  }
  return slot;
}

function registerChildren(
  state: NormalizeState,
  node: NormalizedNode,
  source: Record<string, any>,
  depth: number,
): void {
  if (depth > 200) return;

  if (Array.isArray(source.elements)) {
    source.elements.forEach((child: unknown) => {
      const childId = registerTreeItem(state, child, node.id, depth + 1);
      if (childId && !node.childIds.includes(childId)) node.childIds.push(childId);
    });
  }

  if (Array.isArray(source.children)) {
    source.children.forEach((child: unknown) => {
      if (typeof child === 'string' || typeof child === 'number') {
        // 前向引用（子元素在 elementsMap 里排在后面）留给最后统一解析
        state.pendingChildren.push({ parentId: node.id, childId: String(child) });
        return;
      }
      const childId = registerTreeItem(state, child, node.id, depth + 1);
      if (childId && !node.childIds.includes(childId)) node.childIds.push(childId);
    });
  }

  if (Array.isArray(source.slots)) {
    source.slots.forEach((slot: unknown) => {
      if (!isPlainObject(slot) || typeof slot.name !== 'string' || !slot.name) {
        state.warnings.push(createIssue('warning', 'invalid_slot', `元素「${node.id}」存在无法识别的插槽，已忽略`));
        return;
      }
      const target = ensureSlot(node, slot.name);
      if (Array.isArray(slot.elements)) {
        slot.elements.forEach((child: unknown) => {
          const childId = registerTreeItem(state, child, node.id, depth + 1);
          if (childId && !target.childIds.includes(childId)) target.childIds.push(childId);
        });
      }
    });
  }
}

/** 注册一个树节点：对象（可能是完整组件）或字符串 id */
function registerTreeItem(
  state: NormalizeState,
  item: unknown,
  parentId: string | undefined,
  depth: number,
): string | null {
  if (typeof item === 'string' || typeof item === 'number') {
    const id = String(item);
    const node = state.nodes.get(id);
    if (!node) {
      state.errors.push(createIssue('error', 'missing_ref', `引用了不存在的元素「${id}」`, { elementId: id }));
      return null;
    }
    attachParent(state, node, parentId);
    return id;
  }
  if (!isPlainObject(item)) {
    state.errors.push(createIssue('error', 'invalid_element', 'elements 中存在非对象元素，已忽略'));
    return null;
  }

  let id = normalizeId(item.id);
  if (!id) {
    state.generated += 1;
    id = `ai_el_${state.generated}`;
    state.warnings.push(createIssue('warning', 'generated_id', `存在缺少 id 的元素，已生成「${id}」`));
  }

  let node = state.nodes.get(id);
  if (!node) {
    node = createNode(id);
    state.nodes.set(id, node);
  }
  absorbData(state, node, item, 'tree');
  attachParent(state, node, parentId);
  registerChildren(state, node, item, depth);
  return id;
}

function normalizeAiPageSchema(raw: unknown, context: AiPageSchemaContext): NormalizeState {
  const state: NormalizeState = {
    nodes: new Map(),
    roots: [],
    errors: [],
    warnings: [],
    generated: 0,
    pendingChildren: [],
  };

  if (!isPlainObject(raw)) {
    state.errors.push(createIssue('error', 'invalid_schema', 'AI 返回的结构不是对象'));
    return state;
  }
  const rawElementsMap = raw.elementsMap;
  const rawElements = raw.elements;

  if (!Array.isArray(rawElements)) {
    state.errors.push(createIssue('error', 'invalid_schema', 'elements 必须是数组'));
  }
  if (!isPlainObject(rawElementsMap)) {
    state.errors.push(createIssue('error', 'invalid_schema', 'elementsMap 必须是对象'));
  }

  // 1) 先展开 elementsMap：它承载元素自身数据，也允许条目内嵌子树（存量形状）
  Object.entries(isPlainObject(rawElementsMap) ? rawElementsMap : {}).forEach(([key, entry]) => {
    if (!isPlainObject(entry)) {
      state.errors.push(createIssue('error', 'invalid_element', `元素「${key}」不是对象`));
      return;
    }
    const id = normalizeId(entry.id, key) || key;
    if (entry.id !== undefined && String(entry.id) !== key) {
      state.warnings.push(
        createIssue('warning', 'key_mismatch', `elementsMap 键「${key}」与元素 id「${entry.id}」不一致，已按 id 处理`, {
          elementId: id,
        }),
      );
    }
    let node = state.nodes.get(id);
    if (!node) {
      node = createNode(id);
      state.nodes.set(id, node);
    }
    absorbData(state, node, entry, 'map');
    registerChildren(state, node, entry, 0);
  });

  // 2) 再按 elements 树确定根顺序，并补齐只出现在树里的节点
  if (Array.isArray(rawElements)) {
    rawElements.forEach((item: unknown) => {
      const id = registerTreeItem(state, item, undefined, 0);
      if (id && !state.roots.includes(id)) state.roots.push(id);
    });
  }

  // 3) 解析 children 字符串引用（此时所有条目都已注册）
  const reportedMissing = new Set<string>();
  state.pendingChildren.forEach(({ parentId, childId }) => {
    const node = state.nodes.get(childId);
    const parent = state.nodes.get(parentId);
    if (!node || !parent) {
      const key = `${parentId}->${childId}`;
      if (!reportedMissing.has(key)) {
        reportedMissing.add(key);
        state.errors.push(
          createIssue('error', 'missing_ref', `元素「${parentId}」引用了不存在的子元素「${childId}」`, {
            elementId: parentId,
          }),
        );
      }
      return;
    }
    attachParent(state, node, parentId);
    if (!parent.childIds.includes(childId)) parent.childIds.push(childId);
  });

  // 4) 没有根、但表里有元素：按无父级元素兜底
  if (!state.roots.length && state.nodes.size) {
    const fallbackRoots = [...state.nodes.values()].filter((node) => node.parents.size === 0).map((node) => node.id);
    if (fallbackRoots.length) {
      state.warnings.push(createIssue('warning', 'missing_roots', 'AI 未返回 elements 根节点，已把无父级的元素作为根'));
      state.roots = fallbackRoots;
    }
  }

  return state;
}

interface TraverseResult {
  order: string[];
  depth: number;
  cycleIds: string[];
}

/** 从根向下遍历：顺带检测环、统计深度、剔除走不到的节点 */
function traverse(state: NormalizeState, context: AiPageSchemaContext): TraverseResult {
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const order: string[] = [];
  const cycleIds: string[] = [];
  let maxDepth = 0;

  const visit = (id: string, depth: number) => {
    if (visiting.has(id)) {
      cycleIds.push(id);
      return;
    }
    if (visited.has(id)) return;
    const node = state.nodes.get(id);
    if (!node) return;
    visiting.add(id);
    maxDepth = Math.max(maxDepth, depth);
    order.push(id);
    node.childIds.forEach((childId) => visit(childId, depth + 1));
    node.slots.forEach((slot) => slot.childIds.forEach((childId) => visit(childId, depth + 1)));
    visiting.delete(id);
    visited.add(id);
  };

  state.roots.forEach((id) => visit(id, 1));

  const maxDepthLimit = context.maxDepth ?? DEFAULT_MAX_DEPTH;
  const maxElements = context.maxElements ?? DEFAULT_MAX_ELEMENTS;

  if (cycleIds.length) {
    state.errors.push(
      createIssue('error', 'cycle', `元素树存在环：${[...new Set(cycleIds)].join('、')}`, {
        elementId: cycleIds[0],
      }),
    );
  }
  if (visited.size > maxElements) {
    state.errors.push(createIssue('error', 'too_many', `页面元素数量超过上限（${visited.size} > ${maxElements}）`));
  }
  if (maxDepth > maxDepthLimit) {
    state.errors.push(createIssue('error', 'too_deep', `页面嵌套层级过深（${maxDepth} > ${maxDepthLimit}）`));
  }

  const orphans = [...state.nodes.keys()].filter((id) => !visited.has(id));
  if (orphans.length) {
    state.warnings.push(
      createIssue(
        'warning',
        'orphan',
        `${orphans.length} 个元素没有连到页面树上，已忽略：${orphans.slice(0, 8).join('、')}`,
      ),
    );
  }

  return { order: order.filter((id) => visited.has(id)), depth: maxDepth, cycleIds };
}

function normalizeSlotPlacement(state: NormalizeState) {
  state.nodes.forEach((node) => {
    if (!node.type || !node.slots.length) return;
    const declared = getAiComponentSlots(node.type);
    const kept: Array<{ name: string; childIds: string[] }> = [];
    node.slots.forEach((slot) => {
      const shouldKeep = slot.name !== '__dropZone__' && declared.includes(slot.name);
      if (shouldKeep) {
        kept.push(slot);
        return;
      }
      if (slot.name !== '__dropZone__') {
        state.warnings.push(
          createIssue(
            'warning',
            'unknown_slot',
            `组件「${getAiComponentName(node.type)}」没有名为「${slot.name}」的插槽，内容已并入默认插槽`,
            { elementId: node.id, elementType: node.type },
          ),
        );
      }
      slot.childIds.forEach((childId) => {
        if (!node.childIds.includes(childId)) node.childIds.push(childId);
      });
    });
    node.slots = kept;
  });
}

function normalizeConfig(node: NormalizedNode, missingConfigIds: string[]): ConfigType {
  const defaults = createAiComponentConfig(node.type);
  const aiConfig = isPlainObject(node.config) ? node.config : null;
  if (!aiConfig) missingConfigIds.push(node.id);
  const source = aiConfig || {};
  return {
    ...defaults,
    ...source,
    props: { ...defaults.props, ...(isPlainObject(source.props) ? source.props : {}) },
    style: { ...defaults.style, ...(isPlainObject(source.style) ? source.style : {}) },
    scopeCss: typeof source.scopeCss === 'string' ? source.scopeCss : defaults.scopeCss,
    scopeStyle: { ...defaults.scopeStyle, ...(isPlainObject(source.scopeStyle) ? source.scopeStyle : {}) },
    events: Array.isArray(source.events) ? source.events : defaults.events,
    api: { ...defaults.api, ...(isPlainObject(source.api) ? source.api : {}) },
    source: source.source ?? defaults.source,
  } as ConfigType;
}

function buildSchema(
  state: NormalizeState,
  order: string[],
): { elements: ComItemType[]; elementsMap: Record<string, ComponentEntryType>; missingConfigIds: string[] } {
  const elementsMap: Record<string, ComponentEntryType> = {};
  const missingConfigIds: string[] = [];

  const buildLightNode = (id: string): ComItemType => {
    const node = state.nodes.get(id)!;
    const light: ComItemType = {
      id: node.id,
      type: node.type,
      name: node.name || getAiComponentName(node.type),
      elements: node.childIds.map(buildLightNode),
    };
    if (node.parentId) light.parentId = node.parentId;
    if (node.slots.length) {
      light.slots = node.slots.map((slot) => ({
        name: slot.name,
        elements: slot.childIds.map(buildLightNode),
      }));
    }
    return light;
  };

  order.forEach((id) => {
    const node = state.nodes.get(id)!;
    const entry: ComponentEntryType = {
      id: node.id,
      type: node.type,
      name: node.name || getAiComponentName(node.type),
      config: normalizeConfig(node, missingConfigIds),
      methods: Array.isArray(node.methods) ? (node.methods as any[]) : [],
      api: isPlainObject(node.api) ? node.api : {},
    };
    if (node.parentId) entry.parentId = node.parentId;
    if (Array.isArray(node.events)) entry.events = node.events as Array<{ name: string; value: string }>;
    elementsMap[id] = entry;
  });

  const elements = state.roots.map(buildLightNode);
  return { elements, elementsMap, missingConfigIds };
}

interface ApiMergeResult {
  toAdd: Record<string, ApiDefinition>;
  ignored: string[];
  addedCount: number;
}

function normalizeApiDefinition(id: string, raw: unknown): ApiDefinition {
  const source = isPlainObject(raw) ? raw : {};
  const sourceType =
    source.sourceType === 'static' || source.sourceType === 'api' ? source.sourceType : source.url ? 'api' : 'static';
  return {
    ...source,
    id,
    name: typeof source.name === 'string' && source.name ? source.name : id,
    sourceType,
    autoLoad: Boolean(source.autoLoad),
    result: {
      code: 'code',
      codeValue: 0,
      data: 'data',
      msg: 'message',
      ...(isPlainObject(source.result) ? source.result : {}),
    },
    tips: { success: '', fail: '', isError: false, ...(isPlainObject(source.tips) ? source.tips : {}) },
  } as ApiDefinition;
}

function mergeApis(raw: unknown, current: Record<string, ApiDefinition>): ApiMergeResult {
  const result: ApiMergeResult = { toAdd: {}, ignored: [], addedCount: 0 };
  if (raw === undefined) return result;
  if (!isPlainObject(raw)) {
    result.ignored.push('接口：AI 返回的 apis 不是对象，已忽略');
    return result;
  }

  Object.entries(raw).forEach(([id, api]) => {
    if (!current[id]) {
      result.toAdd[id] = normalizeApiDefinition(id, api);
      result.addedCount += 1;
      return;
    }
    // 出站投影剥掉了 headers / interceptors / requestArgs，覆盖会丢本页配置，所以只增不改
    if (stableStringify(api) !== stableStringify(buildComparableApiSource(current[id]))) {
      result.ignored.push(`接口「${id}」的修改（已有定义保持不变）`);
    }
  });

  Object.keys(current).forEach((id) => {
    if (!(id in raw)) result.ignored.push(`接口「${id}」的删除`);
  });

  return result;
}

function buildComparableApiSource(api: ApiDefinition): Record<string, unknown> {
  const projected: Record<string, unknown> = {};
  API_OUTBOUND_FIELDS.forEach((key) => {
    if (api[key as keyof ApiDefinition] !== undefined) projected[key] = api[key as keyof ApiDefinition];
  });
  if (!projected.id) projected.id = api.id;
  return projected;
}

function buildDiff(
  nextMap: Record<string, ComponentEntryType>,
  currentMap: Record<string, ComponentEntryType> | undefined,
): AiChatDiffSummary {
  const before = currentMap || {};
  const byType = new Map<string, AiChatDiffEntry>();
  let added = 0;
  let modified = 0;
  let deleted = 0;

  const touch = (type: string, field: 'added' | 'modified' | 'deleted') => {
    const name = getAiComponentName(type);
    let entry = byType.get(type);
    if (!entry) {
      entry = { type, name, added: 0, modified: 0, deleted: 0 };
      byType.set(type, entry);
    }
    entry[field] += 1;
  };

  Object.keys(nextMap).forEach((id) => {
    const beforeEntry = before[id];
    if (!beforeEntry) {
      added += 1;
      touch(nextMap[id].type, 'added');
      return;
    }
    if (stableStringify(beforeEntry) !== stableStringify(nextMap[id])) {
      modified += 1;
      touch(nextMap[id].type, 'modified');
    }
  });

  Object.keys(before).forEach((id) => {
    if (!nextMap[id]) {
      deleted += 1;
      touch(before[id].type, 'deleted');
    }
  });

  const grouped = [...byType.values()].sort(
    (left, right) =>
      right.added + right.modified + right.deleted - (left.added + left.modified + left.deleted) ||
      left.name.localeCompare(right.name),
  );
  return { added, modified, deleted, byType: grouped };
}

/** 页面级字段本期不应用，逐项写进预览的「未应用」 */
function collectIgnoredPageFields(raw: Record<string, any>): string[] {
  const ignored: string[] = [];
  if (Array.isArray(raw.variables) && raw.variables.length) ignored.push(`页面变量（${raw.variables.length} 项）`);
  if (raw.dicts && typeof raw.dicts === 'object') {
    const count = Array.isArray(raw.dicts) ? raw.dicts.length : Object.keys(raw.dicts).length;
    if (count) ignored.push(`页面字典（${count} 项）`);
  }
  if (isPlainObject(raw.config) && Object.keys(raw.config).length) ignored.push('页面配置');
  if (Array.isArray(raw.events) && raw.events.length) ignored.push(`页面事件（${raw.events.length} 项）`);
  if (Array.isArray(raw.styleSetIds) && raw.styleSetIds.length) ignored.push('页面样式集');
  return ignored;
}

/**
 * 归一化 + 校验 + diff。有 error 时 `schema = null`。
 */
export function prepareAiPageSchema(raw: unknown, context: AiPageSchemaContext): AiPreparedPageSchema {
  const state = normalizeAiPageSchema(raw, context);

  if (!isPlainObject(raw)) {
    return {
      schema: null,
      validation: { ok: false, errors: state.errors, warnings: state.warnings },
      apisToAdd: {},
      ignored: [],
    };
  }

  const rawMap = isPlainObject(raw.elementsMap) ? raw.elementsMap : {};

  // 3.1 页面归属：强制用当前页面
  if (raw.pageId !== undefined && String(raw.pageId) !== context.pageId) {
    state.warnings.push(
      createIssue('warning', 'page_id_ignored', `AI 返回的 pageId「${raw.pageId}」已忽略，使用当前页面 ID`),
    );
  }
  if (raw.pageName !== undefined && String(raw.pageName) !== context.pageName) {
    state.warnings.push(
      createIssue('warning', 'page_name_ignored', `AI 返回的 pageName「${raw.pageName}」已忽略，使用当前页面名称`),
    );
  }

  // 3.2 组件类型校验：允许目录内的类型 + 当前页面已在用的类型（AI 会原样回传存量组合组件）
  const allowedTypes = new Set<string>();
  Object.keys(context.currentElementsMap || {}).forEach((id) => {
    const type = context.currentElementsMap?.[id]?.type;
    if (type) allowedTypes.add(type);
  });
  state.nodes.forEach((node) => {
    if (!node.type) {
      state.errors.push(
        createIssue('error', 'missing_type', `元素「${node.id}」缺少 type，无法渲染`, { elementId: node.id }),
      );
      return;
    }
    if (!isAiComponentType(node.type) && !allowedTypes.has(node.type)) {
      state.errors.push(
        createIssue('error', 'unknown_type', `元素「${node.id}」使用了未知组件类型「${node.type}」`, {
          elementId: node.id,
          elementType: node.type,
        }),
      );
    }
  });

  normalizeSlotPlacement(state);

  const traversal = traverse(state, context);

  // 3.3 map 里出现但树里走不到的元素不算错误，但必须从结果里剔除（已在 traverse 里提示）

  const built = traversal.cycleIds.length
    ? { elements: [], elementsMap: {}, missingConfigIds: [] as string[] }
    : buildSchema(state, traversal.order);

  if (built.missingConfigIds.length) {
    state.warnings.push(
      createIssue(
        'warning',
        'missing_config',
        `${built.missingConfigIds.length} 个元素缺少 config，已用组件默认值补齐：${built.missingConfigIds
          .slice(0, 8)
          .join('、')}`,
      ),
    );
  }

  const apiMerge = mergeApis(raw.apis, context.currentApis || {});
  const diff = buildDiff(built.elementsMap, context.currentElementsMap);
  const ignored = [...collectIgnoredPageFields(raw), ...apiMerge.ignored];
  if (apiMerge.addedCount) ignored.unshift(`新增接口 ${apiMerge.addedCount} 个（将一并写入）`);
  diff.ignored = ignored;

  const ok = state.errors.length === 0 && !traversal.cycleIds.length;
  const schema: AiPageSchemaResult | null = ok
    ? {
        pageId: context.pageId,
        pageName: context.pageName,
        elements: built.elements,
        elementsMap: built.elementsMap,
        apis: apiMerge.toAdd,
      }
    : null;

  const elementsCount = Object.keys(built.elementsMap).length || Object.keys(rawMap).length;
  return {
    schema,
    validation: {
      ok,
      errors: state.errors,
      warnings: state.warnings,
      diff,
      stats: { elements: elementsCount, maxDepth: traversal.depth },
    },
    apisToAdd: apiMerge.toAdd,
    ignored: diff.ignored || [],
  };
}

/**
 * 出站时 AI 上下文里的页面 schema 与入站校验共用同一份空模板：
 * 新页面还没有 pageId / 内容时也要给后端一个合法结构。
 */
export function createEmptyAiPageSchema(pageId: string, pageName: string): Record<string, unknown> {
  return {
    version: 1,
    pageId: pageId || '',
    pageName: pageName || '未命名页面',
    config: {},
    events: [],
    apis: {},
    variables: [],
    dicts: [],
    elements: [],
    elementsMap: {},
  };
}
