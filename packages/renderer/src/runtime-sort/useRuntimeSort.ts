import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue';
import { componentCatalog, configRegistry, type ComponentConfig } from '@free-code/components';
import { resolveRuntimeSortConfig } from '@free-code/types';
import type { ComItemType, ComponentEntryType, PageConfigProps, RuntimeSortScope } from '@free-code/types';
import { RUNTIME_SORT_HISTORY_LIMIT, RUNTIME_SORT_SAVE_DELAY } from './constants';
import {
  applyRuntimeSortPlacements,
  buildLayoutIndex,
  buildSortOutline,
  clonePlacements,
  createRuntimeSortRules,
  deriveLayoutElementsMap,
  listKeyOf,
  moveLayoutNode,
  type RuntimeSortMoveTarget,
  type RuntimeSortPlacements,
} from './layout';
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
}

/**
 * 渲染端排序的运行时状态：布局树、本地覆盖、撤销栈与自动保存。
 *
 * 布局永远由「页面树 + 覆盖」现算，不把结果写回 props；组件实例按 element.id 的 key 保持稳定，
 * 同列表内移动不会重新挂载，跨父级移动才会。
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
  const history = ref<Array<RuntimeSortPlacements | null>>([]);
  const status = ref<RuntimeSortSaveStatus>('idle');

  const loadPlacements = (): RuntimeSortPlacements | null =>
    enabled.value && storageKey.value ? readRuntimeSortSnapshot(storageKey.value, scope.value) : null;

  placements.value = loadPlacements();
  if (placements.value) status.value = 'saved';

  const layoutElements = computed(() =>
    enabled.value
      ? applyRuntimeSortPlacements(source.elements, placements.value, { scope: scope.value, rules: rules.value })
      : source.elements,
  );
  const layoutElementsMap = computed(() =>
    layoutElements.value === source.elements
      ? source.elementsMap
      : deriveLayoutElementsMap(source.elementsMap, layoutElements.value),
  );
  const outline = computed(() => buildSortOutline(layoutElements.value, rules.value));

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
    if (!pending.key) {
      if (pending.placements) status.value = 'memory';
      return;
    }
    if (!pending.placements) {
      clearRuntimeSortSnapshot(pending.key);
      status.value = 'idle';
      return;
    }
    const written = writeRuntimeSortSnapshot(pending.key, {
      version: 1,
      scope: pending.scope,
      savedAt: Date.now(),
      placements: pending.placements,
    });
    status.value = written ? 'saved' : 'memory';
  };

  watch(placements, () => {
    // 关闭功能只影响渲染，不删访客已有的本地覆盖：重新开启还要能读回来
    if (!enabled.value) return;
    pendingWrite = {
      key: storageKey.value,
      scope: scope.value,
      placements: placements.value ? clonePlacements(placements.value) : null,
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
    placements.value = loadPlacements();
    status.value = placements.value ? 'saved' : 'idle';
  });

  onBeforeUnmount(() => {
    flushPendingSave();
  });

  const pushHistory = () => {
    history.value = [...history.value.slice(-(RUNTIME_SORT_HISTORY_LIMIT - 1)), clonePlacements(placements.value)];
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

  const moveByOffset = (id: string, direction: -1 | 1): boolean => {
    if (!enabled.value) return false;
    const index = buildLayoutIndex(layoutElements.value);
    const info = index.nodes.get(id);
    if (!info) return false;
    const nextIndex = info.index + direction;
    if (nextIndex < 0 || nextIndex >= (index.lists.get(listKeyOf(info.parentId, info.slot)) ?? []).length) {
      return false;
    }
    return moveElement(id, { parentId: info.parentId, slot: info.slot, index: nextIndex });
  };

  const undo = () => {
    if (!history.value.length) return;
    const previous = history.value[history.value.length - 1];
    history.value = history.value.slice(0, -1);
    placements.value = previous ? clonePlacements(previous) : null;
  };

  const reset = () => {
    if (!placements.value) return;
    pushHistory();
    placements.value = null;
  };

  return {
    enabled,
    scope,
    layoutElements,
    layoutElementsMap,
    outline,
    status,
    canUndo: computed(() => history.value.length > 0),
    hasOverride: computed(() => !!placements.value && Object.keys(placements.value).length > 0),
    moveElement,
    moveByOffset,
    undo,
    reset,
  };
}
