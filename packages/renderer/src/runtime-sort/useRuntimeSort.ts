import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue';
import { componentCatalog, configRegistry, type ComponentConfig } from '@free-code/components/core';
import { resolveRuntimeSortConfig } from '@free-code/types';
import type { ComItemType, ComponentEntryType, PageConfigProps, RuntimeSortScope } from '@free-code/types';
import { RUNTIME_SORT_HISTORY_LIMIT, RUNTIME_SORT_SAVE_DELAY } from './constants';
import {
  applyRuntimeSortPlacements,
  buildLayoutIndex,
  clonePlacements,
  createRuntimeSortRules,
  deriveLayoutElementsMap,
  filterHiddenElements,
  listKeyOf,
  moveLayoutNode,
  type RuntimeSortMoveTarget,
  type RuntimeSortPlacements,
} from './layout';
import {
  applyChartOverride,
  applyTableOverride,
  readPropOverrides,
  setChartHidden,
  setChartOrder,
  setTableFixed,
  setTableHidden,
  setTableOrder,
  EMPTY_PROP_OVERRIDES,
  type PropOverrides,
} from './propOverrides';
import {
  clearRuntimeSortSnapshot,
  readRuntimeSortSnapshot,
  runtimeSortStorageKey,
  writeRuntimeSortSnapshot,
} from './storage';

export type RuntimeSortSaveStatus = 'idle' | 'saved' | 'memory';

export interface RuntimeSortSource {
  elements: ComItemType[];
  elementsMap: Record<string, ComponentEntryType>;
  config?: ({ props?: PageConfigProps } & Record<string, any>) | null;
  pageId?: string;
  pageEnv?: string;
  registry?: { configs?: Record<string, ComponentConfig> } | null;
}

const TYPE_NAMES: Record<string, string> = {};
for (const group of componentCatalog) {
  for (const item of group.items) TYPE_NAMES[item.type] = item.name;
}

interface PendingWrite {
  key: string;
  scope: RuntimeSortScope;
  placements: RuntimeSortPlacements | null;
  hiddenIds: string[];
  props: PropOverrides;
}

/**
 * 布局由「页面树 + 覆盖」现算，不写回 props；同列表内移动不重挂载，跨父级才重挂。
 */
export function useRuntimeSort(source: RuntimeSortSource) {
  const sortConfig = computed(() => resolveRuntimeSortConfig(source.config?.props));
  const enabled = computed(() => sortConfig.value.enabled);
  const scope = computed<RuntimeSortScope>(() => sortConfig.value.scope);
  const rules = computed(() =>
    createRuntimeSortRules({ ...configRegistry, ...(source.registry?.configs ?? {}) }, TYPE_NAMES),
  );
  const storageKey = computed(() => (source.pageId ? runtimeSortStorageKey(source.pageId, source.pageEnv) : ''));

  const placements = shallowRef<RuntimeSortPlacements | null>(null);
  const hiddenIds = shallowRef<string[]>([]);
  /** 图表系列 / 表格列的顺序与显隐（访客本机） */
  const propOverrides = shallowRef<PropOverrides>({ ...EMPTY_PROP_OVERRIDES, chart: {}, table: {} });
  /** 一次操作 = 一份快照；位置与隐藏一起回退，否则撤销会让两者错位 */
  const history = ref<Array<{ placements: RuntimeSortPlacements | null; hiddenIds: string[]; props: PropOverrides }>>(
    [],
  );
  const status = ref<RuntimeSortSaveStatus>('idle');

  const loadState = () =>
    enabled.value && storageKey.value ? readRuntimeSortSnapshot(storageKey.value, scope.value) : null;

  const applyState = (
    state: { placements: RuntimeSortPlacements | null; hiddenIds: string[]; props?: unknown } | null,
  ) => {
    placements.value = state?.placements ?? null;
    hiddenIds.value = state?.hiddenIds ?? [];
    propOverrides.value = state?.props ? readPropOverrides(state.props) : { chart: {}, table: {} };
  };

  const initialState = loadState();
  applyState(initialState);
  if (initialState) status.value = 'saved';

  const hiddenSet = computed(() => new Set(hiddenIds.value));

  const sortedElements = computed(() =>
    enabled.value
      ? applyRuntimeSortPlacements(source.elements, placements.value, { scope: scope.value, rules: rules.value })
      : source.elements,
  );
  const layoutElements = computed(() =>
    enabled.value ? filterHiddenElements(sortedElements.value, hiddenSet.value) : source.elements,
  );
  const layoutElementsMap = computed(() => {
    const base =
      layoutElements.value === source.elements
        ? source.elementsMap
        : deriveLayoutElementsMap(source.elementsMap, layoutElements.value);
    const { chart, table } = propOverrides.value;
    const chartIds = Object.keys(chart);
    const tableIds = Object.keys(table);
    if (!chartIds.length && !tableIds.length) return base;
    // 只替换被覆盖的条目：其余保持原对象，避免整棵树重渲染
    const next = { ...base };
    for (const id of chartIds) {
      const entry = next[id];
      if (entry?.config?.props)
        next[id] = { ...entry, config: { ...entry.config, props: applyChartOverride(entry.config.props, chart[id]) } };
    }
    for (const id of tableIds) {
      const entry = next[id];
      if (entry?.config?.props)
        next[id] = { ...entry, config: { ...entry.config, props: applyTableOverride(entry.config.props, table[id]) } };
    }
    return next;
  });

  let pendingWrite: PendingWrite | null = null;
  let saveTimer: ReturnType<typeof setTimeout> | null = null;

  const cancelPendingSave = () => {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
  };

  /** 写入上一份快照（可能属于旧页面 / 旧 scope），切页前必须先 flush，否则定时器醒来会写错 key。 */
  const flushPendingSave = () => {
    cancelPendingSave();
    const pending = pendingWrite;
    pendingWrite = null;
    if (!pending) return;
    const hasProps = Object.keys(pending.props.chart).length > 0 || Object.keys(pending.props.table).length > 0;
    const hasAny =
      Boolean(pending.placements && Object.keys(pending.placements).length) || pending.hiddenIds.length > 0 || hasProps;
    if (!pending.key) {
      if (hasAny) status.value = 'memory';
      return;
    }
    if (!hasAny) {
      clearRuntimeSortSnapshot(pending.key);
      status.value = 'idle';
      return;
    }
    const written = writeRuntimeSortSnapshot(pending.key, {
      version: 1,
      scope: pending.scope,
      savedAt: Date.now(),
      placements: pending.placements ?? {},
      hidden: pending.hiddenIds,
      props: pending.props,
    });
    status.value = written ? 'saved' : 'memory';
  };

  watch([placements, hiddenIds, propOverrides], () => {
    // 关闭功能只影响渲染，不删访客已有的本地覆盖：重新开启还要能读回来
    if (!enabled.value) return;
    pendingWrite = {
      key: storageKey.value,
      scope: scope.value,
      placements: placements.value ? clonePlacements(placements.value) : null,
      hiddenIds: [...hiddenIds.value],
      props: propOverrides.value,
    };
    cancelPendingSave();
    saveTimer = setTimeout(() => {
      saveTimer = null;
      flushPendingSave();
    }, RUNTIME_SORT_SAVE_DELAY);
  });

  watch([() => source.pageId, () => source.pageEnv, scope, enabled], () => {
    flushPendingSave();
    history.value = [];
    const state = loadState();
    applyState(state);
    status.value = state ? 'saved' : 'idle';
  });

  onBeforeUnmount(() => {
    flushPendingSave();
  });

  const pushHistory = () => {
    history.value = [
      ...history.value.slice(-(RUNTIME_SORT_HISTORY_LIMIT - 1)),
      {
        placements: clonePlacements(placements.value),
        hiddenIds: [...hiddenIds.value],
        props: propOverrides.value,
      },
    ];
  };

  const moveElement = (draggingId: string, target: RuntimeSortMoveTarget): boolean => {
    if (!enabled.value) return false;
    const result = moveLayoutNode(layoutElements.value, draggingId, target, {
      scope: scope.value,
      rules: rules.value,
    });
    if (!result) return false;
    pushHistory();
    placements.value = result.placements;
    return true;
  };

  /**
   * 能否沿同一父级 / 插槽上下移：与 `moveByOffset` 共用同一份边界判定，
   * 否则浮动条会出现「可点但点了没反应」。
   */
  const canMoveByOffset = (id: string, direction: -1 | 1): boolean => {
    if (!enabled.value) return false;
    const index = buildLayoutIndex(layoutElements.value);
    const info = index.nodes.get(id);
    if (!info) return false;
    const nextIndex = info.index + direction;
    return nextIndex >= 0 && nextIndex < (index.lists.get(listKeyOf(info.parentId, info.slot)) ?? []).length;
  };

  const moveByOffset = (id: string, direction: -1 | 1): boolean => {
    if (!canMoveByOffset(id, direction)) return false;
    const index = buildLayoutIndex(layoutElements.value);
    const info = index.nodes.get(id);
    if (!info) return false;
    return moveElement(id, { parentId: info.parentId, slot: info.slot, index: info.index + direction });
  };

  const undo = () => {
    if (!history.value.length) return;
    const previous = history.value[history.value.length - 1];
    history.value = history.value.slice(0, -1);
    placements.value = previous ? clonePlacements(previous.placements) : null;
    hiddenIds.value = previous ? [...previous.hiddenIds] : [];
    propOverrides.value = previous ? previous.props : { chart: {}, table: {} };
  };

  const reset = () => {
    const hasProps =
      Object.keys(propOverrides.value.chart).length > 0 || Object.keys(propOverrides.value.table).length > 0;
    if (!placements.value && !hiddenIds.value.length && !hasProps) return;
    pushHistory();
    placements.value = null;
    hiddenIds.value = [];
    propOverrides.value = { chart: {}, table: {} };
  };

  const patchChart = (id: string, next: (current: ReturnType<typeof readPropOverrides>['chart'][string]) => any) => {
    if (!enabled.value || !id) return;
    pushHistory();
    propOverrides.value = {
      ...propOverrides.value,
      chart: { ...propOverrides.value.chart, [id]: next(propOverrides.value.chart[id]) },
    };
  };

  const patchTable = (id: string, next: (current: ReturnType<typeof readPropOverrides>['table'][string]) => any) => {
    if (!enabled.value || !id) return;
    pushHistory();
    propOverrides.value = {
      ...propOverrides.value,
      table: { ...propOverrides.value.table, [id]: next(propOverrides.value.table[id]) },
    };
  };

  /** 图表系列排序 / 显隐：都落在这份本机覆盖里，不回写页面 */
  const setChartSeriesOrder = (id: string, gridIndex: number, order: number[]) =>
    patchChart(id, (current) => setChartOrder(current, gridIndex, order));

  const setChartSeriesHidden = (id: string, gridIndex: number, hidden: number[]) =>
    patchChart(id, (current) => setChartHidden(current, gridIndex, hidden));

  const setTableColumnOrder = (id: string, order: number[]) =>
    patchTable(id, (current) => setTableOrder(current, order));

  const setTableColumnHidden = (id: string, hidden: number[]) =>
    patchTable(id, (current) => setTableHidden(current, hidden));

  /** 列固定同样只落本机（访客改的固定不回写页面） */
  const setTableColumnFixed = (id: string, index: number, side: 'left' | 'right' | '') =>
    patchTable(id, (current) => setTableFixed(current, index, side));

  const toggleHidden = (id: string) => {
    if (!enabled.value || !id) return;
    pushHistory();
    hiddenIds.value = hiddenIds.value.includes(id)
      ? hiddenIds.value.filter((item) => item !== id)
      : [...hiddenIds.value, id];
  };

  const showHidden = (id: string) => {
    if (!hiddenIds.value.includes(id)) return;
    pushHistory();
    hiddenIds.value = hiddenIds.value.filter((item) => item !== id);
  };

  const showAllHidden = () => {
    if (!hiddenIds.value.length) return;
    pushHistory();
    hiddenIds.value = [];
  };

  /** 已隐藏项的名称 / 类型，供「恢复」列表展示；页面里已不存在的 id 直接略过 */
  const hiddenItems = computed(() => {
    const items: Array<{ id: string; name: string; typeLabel: string }> = [];
    for (const id of hiddenIds.value) {
      const entry = source.elementsMap?.[id];
      if (!entry) continue;
      items.push({
        id,
        name: entry.name || rules.value.typeLabel(entry.type) || id,
        typeLabel: rules.value.typeLabel(entry.type),
      });
    }
    return items;
  });

  return {
    enabled,
    scope,
    hiddenItems,
    hiddenIds,
    layoutElements,
    layoutElementsMap,
    status,
    canUndo: computed(() => history.value.length > 0),
    hasOverride: computed(
      () => (!!placements.value && Object.keys(placements.value).length > 0) || hiddenIds.value.length > 0,
    ),
    moveElement,
    moveByOffset,
    canMoveByOffset,
    toggleHidden,
    showHidden,
    showAllHidden,
    propOverrides,
    setChartSeriesOrder,
    setChartSeriesHidden,
    setTableColumnOrder,
    setTableColumnHidden,
    setTableColumnFixed,
    undo,
    reset,
  };
}
