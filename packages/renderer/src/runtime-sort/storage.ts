import type { RuntimeSortScope } from '@free-code/types';
import { RUNTIME_SORT_STORAGE_PREFIX } from './constants';
import type { RuntimeSortPlacements, RuntimeSortPlacement } from './layout';

export interface RuntimeSortSnapshot {
  version: 1;
  scope: RuntimeSortScope;
  savedAt: number;
  placements: RuntimeSortPlacements;
  /** 访客隐藏的组件 id；缺省 = 没有隐藏项（兼容旧快照） */
  hidden?: string[];
  /** 访客对图表系列 / 表格列的顺序与显隐覆盖；缺省 = 没有（兼容旧快照） */
  props?: unknown;
}

/** 本地快照解析结果：位置覆盖 + 隐藏集合 + 组件内部覆盖，三者可独立存在 */
export interface RuntimeSortLocalState {
  placements: RuntimeSortPlacements | null;
  hiddenIds: string[];
  props: unknown;
}

const MAX_HIDDEN = 2000;

const MAX_SNAPSHOT_BYTES = 2 * 1024 * 1024;
const MAX_PLACEMENTS = 20000;

export function normalizeRuntimeSortEnv(env?: string | null): string {
  const value = typeof env === 'string' ? env.trim().toLowerCase() : '';
  return value === 'dev' || value === 'test' || value === 'pre' || value === 'prod' ? value : 'prod';
}

export function runtimeSortStorageKey(pageId: string, env?: string | null): string {
  return `${RUNTIME_SORT_STORAGE_PREFIX}:${encodeURIComponent(pageId)}:${normalizeRuntimeSortEnv(env)}`;
}

/**
 * 隐私模式 / 禁用站点数据下访问 localStorage 本身就可能抛错；
 * 所有读写都从这里取，失败一律当「不可持久化」，功能仍在内存里可用。
 */
function getLocalStorage(): Storage | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

function readPlacement(raw: unknown): RuntimeSortPlacement | null {
  if (!raw || typeof raw !== 'object') return null;
  const source = raw as Record<string, unknown>;
  const parentId = typeof source.parentId === 'string' && source.parentId ? source.parentId : null;
  const slot = parentId && typeof source.slot === 'string' && source.slot ? source.slot : null;
  if (typeof source.index !== 'number' || !Number.isFinite(source.index) || source.index < 0) return null;
  return { parentId, slot, index: Math.trunc(source.index) };
}

function readPlacements(raw: unknown): RuntimeSortPlacements | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const entries = Object.entries(raw as Record<string, unknown>);
  if (entries.length > MAX_PLACEMENTS) return null;
  const placements: RuntimeSortPlacements = {};
  for (const [id, value] of entries) {
    if (!id) return null;
    const placement = readPlacement(value);
    if (!placement) return null;
    placements[id] = placement;
  }
  return placements;
}

/** 隐藏集合校验：只认非空字符串，超量或结构不对直接丢弃（不影响位置覆盖） */
function readHiddenIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const result: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string' || !item) continue;
    result.push(item);
    if (result.length >= MAX_HIDDEN) break;
  }
  return result;
}

/**
 * 读取并校验本地覆盖。scope 不一致时直接删掉：自由调整留下的跨父级位置
 * 在同层级模式下没有意义，留着只会在切回来时把布局弄乱。
 */
export function readRuntimeSortSnapshot(key: string, scope: RuntimeSortScope): RuntimeSortLocalState | null {
  const storage = getLocalStorage();
  if (!storage || !key) return null;
  let raw: string | null;
  try {
    raw = storage.getItem(key);
  } catch {
    return null;
  }
  if (!raw) return null;
  if (raw.length > MAX_SNAPSHOT_BYTES) {
    clearRuntimeSortSnapshot(key);
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    clearRuntimeSortSnapshot(key);
    return null;
  }
  if (!parsed || typeof parsed !== 'object') {
    clearRuntimeSortSnapshot(key);
    return null;
  }
  const snapshot = parsed as Record<string, unknown>;
  if (snapshot.version !== 1) {
    clearRuntimeSortSnapshot(key);
    return null;
  }
  if (snapshot.scope !== scope) {
    clearRuntimeSortSnapshot(key);
    return null;
  }
  const placements = readPlacements(snapshot.placements);
  if (!placements) {
    clearRuntimeSortSnapshot(key);
    return null;
  }
  const hiddenIds = readHiddenIds(snapshot.hidden);
  const props = snapshot.props ?? null;
  // 只有隐藏 / 只有内部覆盖，也都是有效状态：三者互不依赖
  const hasPropsOverride = Boolean(props && Object.keys(props as object).length);
  if (!Object.keys(placements).length && !hiddenIds.length && !hasPropsOverride) return null;
  return {
    placements: Object.keys(placements).length ? placements : null,
    hiddenIds,
    props: hasPropsOverride ? props : null,
  };
}

export function writeRuntimeSortSnapshot(key: string, snapshot: RuntimeSortSnapshot): boolean {
  const storage = getLocalStorage();
  if (!storage || !key) return false;
  try {
    storage.setItem(key, JSON.stringify(snapshot));
    return true;
  } catch {
    return false;
  }
}

export function clearRuntimeSortSnapshot(key: string): boolean {
  const storage = getLocalStorage();
  if (!storage || !key) return false;
  try {
    storage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}
