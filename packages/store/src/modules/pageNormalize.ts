import type {
  ApiDefinition,
  ComItemType,
  ComponentEntryType,
  EventType,
  PageDictRef,
  PageOverlay,
  PageVariable,
  SlotElements,
} from '@free-code/types';
import { asArray, normalizeApiDefinitions } from '@free-code/utils/apiNormalize';
import { normalizeElementsMap } from './editor/cloneUtils';

export interface PageEventItem {
  name: string;
  value: string;
}

export interface NormalizedPageData {
  events: PageEventItem[];
  variables: PageVariable[];
  dicts: PageDictRef[];
  apis: Record<string, ApiDefinition>;
  elements: ComItemType[];
  elementsMap: Record<string, ComponentEntryType>;
  overlays: PageOverlay[];
}

const MAX_TREE_DEPTH = 200;

type RawRecord = Record<string, any>;

function isRecord(value: unknown): value is RawRecord {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function idOf(raw: unknown): string {
  if (typeof raw === 'string' || typeof raw === 'number') return String(raw);
  if (!isRecord(raw)) return '';
  return typeof raw.id === 'string' || typeof raw.id === 'number' ? String(raw.id) : '';
}

/** 旧树用 children，新树用 elements；两者同时存在时按 id 去重后合并。 */
function childrenOf(raw: RawRecord): unknown[] {
  const fromElements = Array.isArray(raw.elements) ? raw.elements : [];
  const fromChildren = Array.isArray(raw.children) ? raw.children : [];
  if (!fromChildren.length) return fromElements;
  if (!fromElements.length) return fromChildren;
  const seen = new Set<string>();
  return [...fromElements, ...fromChildren].filter((child) => {
    const id = idOf(child);
    if (!id) return true;
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

function collectEntries(elementsMap: unknown): Map<string, RawRecord> {
  const entries = new Map<string, RawRecord>();
  if (!isRecord(elementsMap)) return entries;
  Object.entries(elementsMap).forEach(([key, value]) => {
    if (!isRecord(value)) return;
    const id = idOf(value) || key;
    if (!id) return;
    entries.set(id, { ...value, id });
  });
  return entries;
}

/** 一棵结构树（主页面 / 某个弹框层）的归一：集合转数组、旧 children 转 elements、剥离内嵌子树。 */
function normalizeTree(rawElements: unknown, rawElementsMap: unknown) {
  const entries = collectEntries(rawElementsMap);
  const placed = new Set<string>();

  const walk = (rawNode: unknown, parentId: string | undefined, depth: number): ComItemType | null => {
    if (depth > MAX_TREE_DEPTH) {
      console.warn('[PageNormalize] 组件树超过最大深度 200，已截断');
      return null;
    }
    const id = idOf(rawNode);
    if (!id) {
      console.warn('[PageNormalize] 跳过缺少 id 的组件节点');
      return null;
    }
    if (placed.has(id)) {
      console.warn(`[PageNormalize] 组件 ${id} 被重复挂载或形成环，已跳过`);
      return null;
    }
    const inlineNode = isRecord(rawNode) ? rawNode : null;
    const entry = entries.get(id);
    const node = inlineNode || entry;
    if (!node) {
      console.warn(`[PageNormalize] 找不到组件 ${id} 的定义，已跳过`);
      return null;
    }
    const rawType = node.type ?? entry?.type;
    const type = typeof rawType === 'string' ? rawType.trim() : '';
    if (!type) {
      console.warn(`[PageNormalize] 组件 ${id} 缺少 type，已跳过`);
      return null;
    }

    placed.add(id);
    if (!entries.has(id)) entries.set(id, { ...node, id });
    const storedEntry = entries.get(id);
    if (storedEntry) storedEntry.parentId = parentId;

    const rawName = node.name ?? entry?.name;
    const name = typeof rawName === 'string' || typeof rawName === 'number' ? rawName : type;
    // name 只写在树里、map 里缺失时回填：树只存结构，名称属于数据，Tool 等读的是 map
    if (storedEntry && (storedEntry.name == null || storedEntry.name === '')) storedEntry.name = name;
    const elements = childrenOf(node)
      .map((child) => walk(child, id, depth + 1))
      .filter((child): child is ComItemType => !!child);

    const slots: SlotElements[] = [];
    asArray<RawRecord>(node.slots).forEach((slot) => {
      if (!isRecord(slot) || typeof slot.name !== 'string' || !slot.name) return;
      const slotElements = childrenOf(slot)
        .map((child) => walk(child, id, depth + 1))
        .filter((child): child is ComItemType => !!child);
      if (slotElements.length) slots.push({ name: slot.name, elements: slotElements });
    });

    return {
      id,
      type,
      name,
      parentId,
      elements,
      ...(slots.length ? { slots } : {}),
    };
  };

  const elements = asArray<unknown>(rawElements)
    .map((root) => walk(root, undefined, 0))
    .filter((root): root is ComItemType => !!root);

  return {
    elements,
    elementsMap: normalizeElementsMap(Object.fromEntries(entries)),
  };
}

function normalizeOverlay(raw: unknown): PageOverlay | null {
  if (!isRecord(raw)) return null;
  const id = idOf(raw);
  if (!id) {
    console.warn('[PageNormalize] 跳过缺少 id 的弹框层');
    return null;
  }
  const tree = normalizeTree(raw.elements, raw.elementsMap);
  const config = isRecord(raw.config) ? raw.config : {};
  const kind = raw.kind === 'drawer' ? 'drawer' : 'modal';
  return {
    id,
    kind,
    name: String(raw.name || raw.title || id),
    title: String(raw.title || raw.name || (kind === 'drawer' ? '抽屉' : '弹窗')),
    visibleVar: typeof raw.visibleVar === 'string' ? raw.visibleVar : '',
    zIndex: Number.isFinite(Number(raw.zIndex)) ? Number(raw.zIndex) : 2000,
    width: typeof raw.width === 'string' ? raw.width : undefined,
    height: typeof raw.height === 'string' ? raw.height : undefined,
    direction: ['rtl', 'ltr', 'ttb', 'btt'].includes(raw.direction) ? raw.direction : undefined,
    elements: tree.elements,
    elementsMap: tree.elementsMap,
    config: {
      events: asArray<EventType>(config.events),
      closeOnClickModal: config.closeOnClickModal,
      closeOnPressEscape: config.closeOnPressEscape,
      destroyOnClose: config.destroyOnClose,
      showFooter: config.showFooter,
      confirmText: config.confirmText,
      cancelText: config.cancelText,
      closeOnConfirm: config.closeOnConfirm,
    },
  };
}

/**
 * 页面数据入口归一：集合转数组、旧 children 树转 elements、旧 dataSource 转 api。
 * 主页面和每个弹框层分别走同一套树归一。
 */
export function normalizePageData(raw: unknown): NormalizedPageData {
  const source = isRecord(raw) ? raw : {};
  const main = normalizeTree(source.elements, source.elementsMap);
  const overlays = asArray<RawRecord>(source.overlays)
    .map((overlay) => normalizeOverlay(overlay))
    .filter((overlay): overlay is PageOverlay => !!overlay);

  return {
    events: asArray<PageEventItem>(source.events),
    variables: asArray<PageVariable>(source.variables),
    dicts: asArray<PageDictRef>(source.dicts),
    apis: normalizeApiDefinitions(source.apis),
    elements: main.elements,
    elementsMap: main.elementsMap,
    overlays,
  };
}
