import type { ComItemType, ComponentEntryType, RuntimeSortScope } from '@free-code/types';
import { RUNTIME_SORT_CONTAINER_TYPES, RUNTIME_SORT_SLOT_LABELS } from './constants';

/**
 * 访客排序纯逻辑：从页面树收集列表、合并本地覆盖、执行一次移动；列表身份是 (parentId, slot)。
 */

export interface RuntimeSortPlacement {
  parentId: string | null;
  slot: string | null;
  index: number;
}

export type RuntimeSortPlacements = Record<string, RuntimeSortPlacement>;

export interface RuntimeSortMoveTarget {
  parentId: string | null;
  slot: string | null;
  index: number;
}

export interface RuntimeSortRules {
  isContainer(node: ComItemType): boolean;
  /** 组件 Schema 声明的具名插槽（已过滤 virtual） */
  declaredSlots(type: string): string[];
  slotLabel(type: string, slotName: string): string;
  typeLabel(type: string): string;
}

interface RuntimeSortConfigLike {
  slots?: Array<{ name?: string; label?: string; virtual?: boolean }>;
}

interface LayoutNodeInfo {
  node: ComItemType;
  parentId: string | null;
  slot: string | null;
  index: number;
}

export interface LayoutIndex {
  nodes: Map<string, LayoutNodeInfo>;
  /** listKey → 有序 id */
  lists: Map<string, string[]>;
  duplicateIds: string[];
}

interface EffectivePlacement {
  parentId: string | null;
  slot: string | null;
  index: number;
}

export function listKeyOf(parentId: string | null, slot: string | null): string {
  if (!parentId) return 'root';
  return slot === null ? `el:${parentId}` : `slot:${parentId}:${encodeURIComponent(slot)}`;
}

export function parseListKey(key: string): { parentId: string | null; slot: string | null } | null {
  if (key === 'root') return { parentId: null, slot: null };
  if (key.startsWith('el:')) return { parentId: key.slice(3), slot: null };
  if (key.startsWith('slot:')) {
    const rest = key.slice(5);
    const separator = rest.indexOf(':');
    if (separator <= 0) return null;
    return { parentId: rest.slice(0, separator), slot: decodeURIComponent(rest.slice(separator + 1)) };
  }
  return null;
}

export function buildLayoutIndex(elements: ComItemType[]): LayoutIndex {
  const nodes = new Map<string, LayoutNodeInfo>();
  const lists = new Map<string, string[]>();
  const duplicateIds: string[] = [];
  const visited = new Set<string>();

  const walk = (list: ComItemType[], parentId: string | null, slot: string | null) => {
    const key = listKeyOf(parentId, slot);
    const ids: string[] = [];
    for (const [index, node] of list.entries()) {
      if (visited.has(node.id)) {
        duplicateIds.push(node.id);
        continue;
      }
      visited.add(node.id);
      nodes.set(node.id, { node, parentId, slot, index });
      ids.push(node.id);
      walk(node.elements ?? [], node.id, null);
      for (const slotEntry of node.slots ?? []) {
        walk(slotEntry.elements ?? [], node.id, slotEntry.name);
      }
    }
    lists.set(key, ids);
  };

  walk(elements ?? [], null, null);
  return { nodes, lists, duplicateIds };
}

function normalizePlacement(raw: RuntimeSortPlacement, fallbackIndex: number): EffectivePlacement {
  const parentId = typeof raw.parentId === 'string' && raw.parentId ? raw.parentId : null;
  const slot = parentId && typeof raw.slot === 'string' && raw.slot ? raw.slot : null;
  const index = Number.isFinite(raw.index) ? Math.max(0, Math.trunc(raw.index)) : fallbackIndex;
  return { parentId, slot, index };
}

function isAncestorInIndex(index: LayoutIndex, candidateId: string, ancestorId: string): boolean {
  let current: string | null | undefined = index.nodes.get(candidateId)?.parentId;
  let guard = 0;
  while (current && guard < index.nodes.size) {
    if (current === ancestorId) return true;
    current = index.nodes.get(current)?.parentId;
    guard += 1;
  }
  return false;
}

function isValidPlacement(
  index: LayoutIndex,
  id: string,
  placement: EffectivePlacement,
  options: { scope: RuntimeSortScope; rules: RuntimeSortRules },
  rejectDescendants: boolean,
): boolean {
  const info = index.nodes.get(id);
  if (!info) return false;
  const { scope, rules } = options;

  // 自引用不会被 isAncestorInIndex 拦到（父链从自己的 parent 起算）
  if (placement.parentId === id) return false;

  if (scope === 'sibling') {
    if (placement.parentId !== info.parentId) return false;
    if (placement.slot !== info.slot) return false;
  }

  if (!placement.parentId) {
    // 根层级没有插槽；Tab 不能失去 Tabs 父级，其余类型允许
    return info.node.type !== 'Tab';
  }

  const parent = index.nodes.get(placement.parentId);
  if (!parent) return false;

  const isOriginalParent = placement.parentId === info.parentId;
  if (!isOriginalParent && !rules.isContainer(parent.node)) return false;

  if (placement.slot !== null) {
    const existsOnParent = (parent.node.slots ?? []).some((slotEntry) => slotEntry.name === placement.slot);
    if (!existsOnParent && !rules.declaredSlots(parent.node.type).includes(placement.slot)) return false;
  }

  // 运行时拿不到 childTypes；只硬保 Tabs ↔ Tab 这一条，破坏它整块内容直接渲染不出来
  if (info.node.type === 'Tab' && parent.node.type !== 'Tabs') return false;
  if (parent.node.type === 'Tabs' && info.node.type !== 'Tab') return false;

  // 应用本地快照时不看基准树的祖先关系：多次移动后「当前树」与基准树已不同，
  // 真正要防的是最终成环，由 findCycleIds 处理。单次拖拽仍要求目标不是自己的后代。
  return !rejectDescendants || !isAncestorInIndex(index, placement.parentId, id);
}

/** 找出最终父子关系里所有落在环上的节点；它们必须全部回退到原始位置。 */
function findCycleIds(parents: Map<string, string | null>): Set<string> {
  const states = new Map<string, 0 | 1 | 2>();
  const stack: string[] = [];
  const inCycle = new Set<string>();

  const visit = (id: string) => {
    const state = states.get(id) ?? 0;
    if (state === 2) return;
    if (state === 1) {
      const start = stack.lastIndexOf(id);
      for (let cursor = Math.max(start, 0); cursor < stack.length; cursor += 1) inCycle.add(stack[cursor]);
      return;
    }
    states.set(id, 1);
    stack.push(id);
    const parentId = parents.get(id);
    if (parentId) visit(parentId);
    stack.pop();
    states.set(id, 2);
  };

  for (const id of parents.keys()) visit(id);
  return inCycle;
}

function computeEffectivePlacements(
  index: LayoutIndex,
  placements: RuntimeSortPlacements,
  options: { scope: RuntimeSortScope; rules: RuntimeSortRules },
): Map<string, EffectivePlacement> {
  const effective = new Map<string, EffectivePlacement>();
  for (const [id, info] of index.nodes) {
    const raw = placements[id];
    const candidate = raw ? normalizePlacement(raw, info.index) : null;
    effective.set(
      id,
      candidate && isValidPlacement(index, id, candidate, options, false)
        ? candidate
        : { parentId: info.parentId, slot: info.slot, index: info.index },
    );
  }

  const parents = new Map<string, string | null>();
  for (const [id, placement] of effective) parents.set(id, placement.parentId);
  const cycleIds = findCycleIds(parents);
  for (const id of cycleIds) {
    const info = index.nodes.get(id);
    if (info) effective.set(id, { parentId: info.parentId, slot: info.slot, index: info.index });
  }
  return effective;
}

function buildLayoutTree(index: LayoutIndex, groups: Map<string, string[]>): ComItemType[] {
  const extraSlotNames = new Map<string, string[]>();
  for (const [key, ids] of groups) {
    if (!ids.length) continue;
    const parsed = parseListKey(key);
    if (!parsed?.parentId || !parsed.slot) continue;
    const names = extraSlotNames.get(parsed.parentId) ?? [];
    if (!names.includes(parsed.slot)) names.push(parsed.slot);
    extraSlotNames.set(parsed.parentId, names);
  }

  const visiting = new Set<string>();

  const buildList = (parentId: string | null, slot: string | null): ComItemType[] =>
    (groups.get(listKeyOf(parentId, slot)) ?? []).map((id) => buildNode(id));

  const buildNode = (id: string): ComItemType => {
    const info = index.nodes.get(id);
    if (!info) return { id, type: 'Unknown', name: '', elements: [] };
    const node = info.node;
    if (visiting.has(id)) return { ...node, elements: [] };
    visiting.add(id);

    const originalSlots = node.slots ?? [];
    const slotNames: string[] = [];
    for (const slotEntry of originalSlots) {
      if (!slotNames.includes(slotEntry.name)) slotNames.push(slotEntry.name);
    }
    for (const extra of extraSlotNames.get(id) ?? []) {
      if (!slotNames.includes(extra)) slotNames.push(extra);
    }

    const cloned: ComItemType = { ...node, elements: buildList(id, null) };
    if (slotNames.length) {
      cloned.slots = slotNames.map((name) => ({ name, elements: buildList(id, name) }));
    } else {
      delete cloned.slots;
    }
    visiting.delete(id);
    return cloned;
  };

  return buildList(null, null);
}

function listsEqual(base: Map<string, string[]>, next: Map<string, string[]>): boolean {
  for (const [key, ids] of base) {
    const nextIds = next.get(key) ?? [];
    if (ids.length !== nextIds.length) return false;
    for (let cursor = 0; cursor < ids.length; cursor += 1) {
      if (ids[cursor] !== nextIds[cursor]) return false;
    }
  }
  for (const [key, ids] of next) {
    if (!base.has(key) && ids.length) return false;
  }
  return true;
}

/**
 * 把本地覆盖合并回页面树。只遍历当前树里的 id：快照里多出来的直接忽略，
 * 被删除的组件自然消失，新增的组件按原始 index 参与排序。
 */
export function applyRuntimeSortPlacements(
  elements: ComItemType[],
  placements: RuntimeSortPlacements | null | undefined,
  options: { scope: RuntimeSortScope; rules: RuntimeSortRules },
): ComItemType[] {
  if (!placements || !Object.keys(placements).length) return elements;
  const index = buildLayoutIndex(elements);
  if (index.duplicateIds.length) return elements;

  const effective = computeEffectivePlacements(index, placements, options);

  const groups = new Map<string, string[]>();
  for (const key of index.lists.keys()) groups.set(key, []);
  for (const [id, placement] of effective) {
    const key = listKeyOf(placement.parentId, placement.slot);
    const ids = groups.get(key);
    if (ids) ids.push(id);
    else groups.set(key, [id]);
  }
  for (const [key, ids] of groups) {
    ids.sort((left, right) => {
      const leftPlacement = effective.get(left)!;
      const rightPlacement = effective.get(right)!;
      if (leftPlacement.index !== rightPlacement.index) return leftPlacement.index - rightPlacement.index;
      return (index.nodes.get(left)?.index ?? 0) - (index.nodes.get(right)?.index ?? 0);
    });
  }

  if (listsEqual(index.lists, groups)) return elements;
  return buildLayoutTree(index, groups);
}

export function collectLayoutParentIds(elements: ComItemType[]): Map<string, string | null> {
  const result = new Map<string, string | null>();
  const walk = (list: ComItemType[], parentId: string | null) => {
    for (const node of list) {
      result.set(node.id, parentId);
      walk(node.elements ?? [], node.id);
      for (const slotEntry of node.slots ?? []) walk(slotEntry.elements ?? [], node.id);
    }
  };
  walk(elements ?? [], null);
  return result;
}

/** 只有跨父级移动才需要改 elementsMap 的 parentId；同层级排序直接复用原 map。 */
export function deriveLayoutElementsMap(
  elementsMap: Record<string, ComponentEntryType>,
  layoutElements: ComItemType[],
): Record<string, ComponentEntryType> {
  const parents = collectLayoutParentIds(layoutElements);
  let changed = false;
  const result: Record<string, ComponentEntryType> = { ...elementsMap };
  for (const [id, parentId] of parents) {
    const entry = elementsMap[id];
    if (!entry) continue;
    if ((entry.parentId ?? null) === parentId) continue;
    changed = true;
    if (parentId) {
      result[id] = { ...entry, parentId };
    } else {
      const copy = { ...entry };
      delete copy.parentId;
      result[id] = copy;
    }
  }
  return changed ? result : elementsMap;
}

export function placementsFromLists(lists: Map<string, string[]>): RuntimeSortPlacements {
  const placements: RuntimeSortPlacements = {};
  for (const [key, ids] of lists) {
    const parsed = parseListKey(key);
    if (!parsed) continue;
    ids.forEach((id, index) => {
      placements[id] = { parentId: parsed.parentId, slot: parsed.slot, index };
    });
  }
  return placements;
}

/** 拖到第 beforeIndex 个元素之前时，换算成「移除源元素之后」的最终下标。 */
export function finalDropIndex(
  sourceListKey: string,
  sourceIndex: number,
  targetListKey: string,
  insertBeforeIndex: number,
): number {
  if (sourceListKey === targetListKey && sourceIndex >= 0 && sourceIndex < insertBeforeIndex) {
    return insertBeforeIndex - 1;
  }
  return insertBeforeIndex;
}

export function moveLayoutNode(
  elements: ComItemType[],
  draggingId: string,
  target: RuntimeSortMoveTarget,
  options: { scope: RuntimeSortScope; rules: RuntimeSortRules },
): { elements: ComItemType[]; placements: RuntimeSortPlacements } | null {
  const index = buildLayoutIndex(elements);
  if (index.duplicateIds.length) return null;
  const source = index.nodes.get(draggingId);
  if (!source) return null;

  const parentId = target.parentId || null;
  const slot = parentId && target.slot ? target.slot : null;
  const candidate = normalizePlacement({ parentId, slot, index: target.index }, source.index);
  if (!isValidPlacement(index, draggingId, candidate, options, true)) return null;

  const sourceKey = listKeyOf(source.parentId, source.slot);
  const targetKey = listKeyOf(parentId, slot);
  const sourceIds = [...(index.lists.get(sourceKey) ?? [])];
  const sourceIndex = sourceIds.indexOf(draggingId);
  if (sourceIndex < 0) return null;

  sourceIds.splice(sourceIndex, 1);
  const targetIds = sourceKey === targetKey ? sourceIds : [...(index.lists.get(targetKey) ?? [])];
  const insertAt = Math.min(Math.max(candidate.index, 0), targetIds.length);
  if (sourceKey === targetKey && insertAt === sourceIndex) return null;

  targetIds.splice(insertAt, 0, draggingId);
  const groups = new Map(index.lists);
  groups.set(sourceKey, sourceIds);
  groups.set(targetKey, targetIds);

  return {
    elements: buildLayoutTree(index, groups),
    placements: placementsFromLists(groups),
  };
}

export function clonePlacements(placements: RuntimeSortPlacements | null): RuntimeSortPlacements | null {
  if (!placements) return null;
  const result: RuntimeSortPlacements = {};
  for (const [id, placement] of Object.entries(placements)) result[id] = { ...placement };
  return result;
}

export function createRuntimeSortRules(
  configs: Record<string, RuntimeSortConfigLike | undefined>,
  typeNames: Record<string, string>,
): RuntimeSortRules {
  const declaredCache = new Map<string, string[]>();
  const declaredSlots = (type: string): string[] => {
    const cached = declaredCache.get(type);
    if (cached) return cached;
    const slots = (configs[type]?.slots ?? [])
      .filter((slotDef) => !slotDef.virtual && typeof slotDef.name === 'string' && slotDef.name)
      .map((slotDef) => slotDef.name as string);
    declaredCache.set(type, slots);
    return slots;
  };

  return {
    isContainer(node) {
      if (RUNTIME_SORT_CONTAINER_TYPES.has(node.type)) return true;
      if ((node.elements?.length ?? 0) > 0) return true;
      if ((node.slots ?? []).some((slotEntry) => (slotEntry.elements?.length ?? 0) > 0)) return true;
      return declaredSlots(node.type).length > 0;
    },
    declaredSlots,
    slotLabel(type, slotName) {
      const declared = (configs[type]?.slots ?? []).find((slotDef) => slotDef.name === slotName);
      return declared?.label || RUNTIME_SORT_SLOT_LABELS[slotName] || slotName;
    },
    typeLabel(type) {
      return typeNames[type] || type;
    },
  };
}

export interface SortOutlineSlot {
  name: string;
  label: string;
  ids: string[];
}

export interface SortOutlineItem {
  id: string;
  type: string;
  name: string;
  parentId: string | null;
  slot: string | null;
  isContainer: boolean;
  childIds: string[];
  slots: SortOutlineSlot[];
}

export interface SortOutline {
  rootIds: string[];
  items: Record<string, SortOutlineItem>;
  lists: Record<string, string[]>;
  hasSortableList: boolean;
}

/** 给抽屉用的扁平视图模型：元素信息 + 每个列表的有序 id。 */
export function buildSortOutline(elements: ComItemType[], rules: RuntimeSortRules): SortOutline {
  const items: Record<string, SortOutlineItem> = {};
  const lists: Record<string, string[]> = {};

  const walk = (list: ComItemType[], parentId: string | null, slot: string | null) => {
    lists[listKeyOf(parentId, slot)] = list.map((node) => node.id);
    for (const node of list) {
      const slotMap = new Map<string, SortOutlineSlot>();
      for (const slotEntry of node.slots ?? []) {
        slotMap.set(slotEntry.name, {
          name: slotEntry.name,
          label: rules.slotLabel(node.type, slotEntry.name),
          ids: (slotEntry.elements ?? []).map((child) => child.id),
        });
      }
      for (const name of rules.declaredSlots(node.type)) {
        if (!slotMap.has(name)) slotMap.set(name, { name, label: rules.slotLabel(node.type, name), ids: [] });
      }
      const slotList = [...slotMap.values()];
      items[node.id] = {
        id: node.id,
        type: node.type,
        name: String(node.name ?? '') || rules.typeLabel(node.type),
        parentId,
        slot,
        isContainer: rules.isContainer(node),
        childIds: (node.elements ?? []).map((child) => child.id),
        slots: slotList,
      };
      for (const outlined of slotList) lists[listKeyOf(node.id, outlined.name)] = outlined.ids;
      walk(node.elements ?? [], node.id, null);
      for (const slotEntry of node.slots ?? []) walk(slotEntry.elements ?? [], node.id, slotEntry.name);
    }
  };

  walk(elements ?? [], null, null);
  const hasSortableList = Object.values(lists).some((ids) => ids.length >= 2);
  return { rootIds: lists.root ?? [], items, lists, hasSortableList };
}

/**
 * 剔除访客隐藏的节点（连同子树）。
 *
 * 返回新树；没有隐藏项时原样返回，避免无意义的重复渲染。
 * 隐藏只影响渲染，不改页面数据。
 */
export function filterHiddenElements(elements: ComItemType[], hidden: ReadonlySet<string>): ComItemType[] {
  if (!hidden.size) return elements;
  const walk = (list: ComItemType[]): ComItemType[] => {
    const result: ComItemType[] = [];
    for (const node of list) {
      if (hidden.has(node.id)) continue;
      const children = node.elements ? walk(node.elements) : node.elements;
      const slots = node.slots?.length
        ? node.slots.map((slotEntry) =>
            slotEntry.elements ? { ...slotEntry, elements: walk(slotEntry.elements) } : slotEntry,
          )
        : node.slots;
      result.push({ ...node, elements: children, slots });
    }
    return result;
  };
  return walk(elements);
}

/** 收集树里所有节点 id（含插槽子节点），用于判断浮层可选中范围 */
export function collectLayoutIds(elements: ComItemType[]): string[] {
  const ids: string[] = [];
  const walk = (list: ComItemType[]) => {
    for (const node of list) {
      if (!node?.id) continue;
      ids.push(node.id);
      if (node.elements?.length) walk(node.elements);
      for (const slotEntry of node.slots ?? []) {
        if (slotEntry?.elements?.length) walk(slotEntry.elements);
      }
    }
  };
  walk(elements ?? []);
  return ids;
}
