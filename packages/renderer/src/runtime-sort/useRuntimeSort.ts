import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue';
import { componentCatalog, configRegistry, resolveConfig, type ComponentConfig } from '@free-code/components/core';
import { useDataStore } from '@free-code/store';
import { ORDERABLE_LISTS, listKeysOf } from '@free-code/types';
import { migrateChartOverride, migrateColumnOverride } from '@free-code/utils';
import { resolveRuntimeSortConfig } from '@free-code/types';
import type {
  ComItemType,
  ComponentEntryType,
  DisplayOverride,
  PageConfigProps,
  RuntimeSortScope,
} from '@free-code/types';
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
  applyTableOverride,
  hasPropOverrides,
  readPropOverrides,
  setChartGroupOrder,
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
  const propOverrides = shallowRef<PropOverrides>({ ...EMPTY_PROP_OVERRIDES, chart: {}, table: {}, lists: {} });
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
    propOverrides.value = state?.props ? readPropOverrides(state.props) : { chart: {}, table: {}, lists: {} };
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
  const layoutElementsMap = computed(() =>
    layoutElements.value === source.elements
      ? source.elementsMap
      : deriveLayoutElementsMap(source.elementsMap, layoutElements.value),
  );

  /**
   * 结构脚本**产出**后的 props（不含访客覆盖）。
   *
   * 排序条的面板必须基于它：脚本启用时 `config.props.columns / grids` 只是脚本的输入，
   * 拿它展示会和画面对不上。剥离 `displayOverride` 再解析，否则外面再应用一次就成了双重应用。
   */
  const scriptedPropsOf = (id: string): Record<string, any> | null => {
    const entry = source.elementsMap?.[id];
    if (!entry?.config) return null;
    const { displayOverride: _ignored, ...configWithoutView } = entry.config;
    try {
      return (
        (resolveConfig({ ...entry, config: configWithoutView }, useDataStore() as any)?.props as Record<string, any>) ??
        null
      );
    } catch {
      // resolveConfig 内部已回落可视化配置，这里只兜底不抛
      return (entry.config.props as Record<string, any>) ?? null;
    }
  };

  /**
   * 本机覆盖（历史格式：**原始下标**）→ 按**键**的展示覆盖。
   *
   * 翻译基于脚本产出，所以「脚本按年度换列」时不会把隐藏/排序套到别的列上。
   */
  const displayOverrideOf = (id: string): DisplayOverride | undefined => {
    const { table, chart } = propOverrides.value;
    const tableViewRaw = table?.[id];
    const chartViewRaw = chart?.[id];
    const listOverride = propOverrides.value.lists?.[id];
    // 数据卡片这类组件只有列表覆盖，没有 chart/table —— 这里不能提前返回
    if (!tableViewRaw && !chartViewRaw && !listOverride) return undefined;
    const scripted = scriptedPropsOf(id);
    if (!scripted) return undefined;
    const tableView = tableViewRaw ? migrateColumnOverride(tableViewRaw, scripted.columns) : undefined;
    // 图表覆盖含三块：分组顺序（chartGroupOrder）、每组系列顺序（gridOrder）、每组隐藏（hidden）
    const chartView = chartViewRaw ? migrateChartOverride(chartViewRaw, scripted.grids) : undefined;

    // 其余内部有序列表：下标 → 键（键来自同一份注册表，脚本换项也不会错位）
    const listViews: Record<string, { order?: string[]; hidden?: string[] }> = {};
    const entry = source.elementsMap?.[id];
    (entry ? (ORDERABLE_LISTS[entry.type] ?? []) : []).forEach((def) => {
      const raw = propOverrides.value.lists?.[id]?.[def.key];
      if (!raw) return;
      const keys = listKeysOf(def, scripted);
      const pick = (indexes: number[] | undefined): string[] | undefined => {
        const picked = (indexes ?? [])
          .filter((index) => Number.isInteger(index) && index >= 0 && index < keys.length)
          .map((index) => keys[index]);
        return picked.length ? picked : undefined;
      };
      const order = pick(raw.order);
      const hidden = pick(raw.hidden);
      if (!order && !hidden) return;
      listViews[def.key] = { ...(order ? { order } : {}), ...(hidden ? { hidden } : {}) };
    });

    if (!tableView && !chartView && !Object.keys(listViews).length) return undefined;
    return {
      ...(tableView ? { table: tableView } : {}),
      ...(chartView ? { chart: chartView } : {}),
      ...(Object.keys(listViews).length ? { lists: listViews } : {}),
    };
  };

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
    const hasAny =
      Boolean(pending.placements && Object.keys(pending.placements).length) ||
      pending.hiddenIds.length > 0 ||
      // 只改了列/系列/内部列表也算有覆盖，否则会误判成「无调整」而把快照清掉
      hasPropOverrides(pending.props);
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
    propOverrides.value = previous ? previous.props : { chart: {}, table: {}, lists: {} };
  };

  const reset = () => {
    if (!placements.value && !hiddenIds.value.length && !hasPropOverrides(propOverrides.value)) return;
    pushHistory();
    placements.value = null;
    hiddenIds.value = [];
    propOverrides.value = { chart: {}, table: {}, lists: {} };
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
  /** 通用内部列表（数据项 / 描述条目 / 步骤…）的顺序与显隐 */
  const setPropList = (
    id: string,
    listKey: string,
    mutate: (current: { order: number[]; hidden: number[] }) => { order: number[]; hidden: number[] },
  ) => {
    if (!enabled.value || !id) return;
    pushHistory();
    const all = propOverrides.value.lists ?? {};
    const perElement = all[id] ?? {};
    propOverrides.value = {
      ...propOverrides.value,
      lists: { ...all, [id]: { ...perElement, [listKey]: mutate(perElement[listKey] ?? { order: [], hidden: [] }) } },
    };
  };

  const setPropListOrder = (id: string, listKey: string, order: number[]) =>
    setPropList(id, listKey, (current) => ({ order, hidden: [...current.hidden] }));

  const setPropListHidden = (id: string, listKey: string, hidden: number[]) =>
    setPropList(id, listKey, (current) => ({ order: [...current.order], hidden }));

  /** 图表之间的顺序（访客本机）：与「每个图表内的系列顺序」是两件事 */
  const setChartGroupOrderByIndex = (id: string, order: number[]) =>
    patchChart(id, (current) => setChartGroupOrder(current, order));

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
      () =>
        (!!placements.value && Object.keys(placements.value).length > 0) ||
        hiddenIds.value.length > 0 ||
        hasPropOverrides(propOverrides.value),
    ),
    moveElement,
    moveByOffset,
    canMoveByOffset,
    toggleHidden,
    showHidden,
    showAllHidden,
    propOverrides,
    scriptedPropsOf,
    displayOverrideOf,
    setChartSeriesOrder,
    setChartSeriesHidden,
    setChartGroupOrderByIndex,
    setPropListOrder,
    setPropListHidden,
    setTableColumnOrder,
    setTableColumnHidden,
    setTableColumnFixed,
    undo,
    reset,
  };
}
