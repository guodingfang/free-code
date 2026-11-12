import type {
  ApiDefinition,
  ComItemType,
  ComponentEntryType,
  PageDictRef,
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
    // normalizeElementsMap 只收 string id；数字 id 在这里统一收成字符串
    entries.set(id, { ...value, id });
  });
  return entries;
}

/**
 * 页面数据入口归一：集合转数组、旧 children 树转 elements、旧 dataSource 转 api。
 * 只用于加载 / 粘贴边界，不要放进 setElements 这类运行时热路径。
 */
export function normalizePageData(raw: unknown): NormalizedPageData {
  const source = isRecord(raw) ? raw : {};
  const entries = collectEntries(source.elementsMap);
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
    // map 已有条目优先；只有树节点内联了数据才回填，避免内联快照盖掉已落库配置
    if (!entries.has(id)) entries.set(id, { ...node, id });
    // 条目上的 parentId 跟随实际挂载点，结构仍以 elements 树为准
    const storedEntry = entries.get(id);
    if (storedEntry) storedEntry.parentId = parentId;

    const rawName = node.name ?? entry?.name;
    const name = typeof rawName === 'string' || typeof rawName === 'number' ? rawName : type;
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

  const elements = asArray<unknown>(source.elements)
    .map((root) => walk(root, undefined, 0))
    .filter((root): root is ComItemType => !!root);

  return {
    events: asArray<PageEventItem>(source.events),
    variables: asArray<PageVariable>(source.variables),
    dicts: asArray<PageDictRef>(source.dicts),
    apis: normalizeApiDefinitions(source.apis),
    elements,
    elementsMap: normalizeElementsMap(Object.fromEntries(entries)),
  };
}
