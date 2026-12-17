import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useDataStore } from '@free-code/store';
import type { ApiDefinition, ComponentEntryType, PageConfigProps } from '@free-code/types';
import { resolveRuntimeMockConfig } from '@free-code/types';
import { buildRuntimeMockData, type RuntimeMockApiOption } from './mockData';
import {
  clearRuntimeMockSnapshot,
  readRuntimeMockSnapshot,
  runtimeMockStorageKey,
  writeRuntimeMockSnapshot,
} from './storage';

export type RuntimeMockSaveStatus = 'idle' | 'saved' | 'memory';

export interface RuntimeMockSource {
  config?: ({ props?: PageConfigProps } & Record<string, any>) | null;
  pageId?: string;
  pageEnv?: string;
  apis?: Record<string, ApiDefinition>;
  elementsMap?: Record<string, ComponentEntryType>;
}

/**
 * 渲染端接口 Mock：访客把页面接口切到模拟数据的本地覆盖。
 *
 * 只保存在访客浏览器（localStorage），不写页面配置；模拟数据按契约 / 组件字段自动生成。
 */
export function useRuntimeMock(source: RuntimeMockSource) {
  const dataStore = useDataStore();
  const allowed = computed(() => resolveRuntimeMockConfig(source.config?.props).enabled);
  const storageKey = computed(() => (source.pageId ? runtimeMockStorageKey(source.pageId, source.pageEnv) : ''));
  const mockedIds = ref<string[]>([]);
  const status = ref<RuntimeMockSaveStatus>('idle');
  let appliedIds: string[] = [];

  const readStored = (): string[] => {
    if (!storageKey.value) return [];
    return readRuntimeMockSnapshot(storageKey.value) ?? [];
  };

  const validIds = (ids: string[]): string[] => ids.filter((id) => !!source.apis?.[id]);

  const syncStatus = () => {
    if (!allowed.value || !validIds(mockedIds.value).length) {
      status.value = 'idle';
      return;
    }
    status.value = storageKey.value ? 'saved' : 'memory';
  };

  const applyNow = () => {
    const definitions = source.apis || {};
    const nextIds = allowed.value ? validIds(mockedIds.value) : [];
    const mocks: Record<string, unknown> = {};
    nextIds.forEach((apiId) => {
      const fallbackDefinition = definitions[apiId];
      if (!fallbackDefinition) return;
      mocks[apiId] = (request: { definition?: ApiDefinition; params?: Record<string, unknown>; liveData?: unknown }) =>
        buildRuntimeMockData(request?.definition ?? fallbackDefinition, {
          apiId,
          elementsMap: source.elementsMap,
          liveData: request?.liveData ?? dataStore.states?.[apiId]?.data,
          requestArgs: request?.params,
        });
    });
    const changed = new Set([...appliedIds, ...nextIds]);
    dataStore.setRuntimeMocks(mocks);
    appliedIds = [...nextIds];
    changed.forEach((apiId) => {
      if (!definitions[apiId]) return;
      void dataStore.reload(apiId);
    });
  };

  watch(
    () => [source.pageId, source.pageEnv] as const,
    () => {
      mockedIds.value = readStored();
      syncStatus();
      applyNow();
    },
    { immediate: true },
  );

  watch(allowed, () => {
    syncStatus();
    applyNow();
  });

  watch(
    () => source.apis,
    () => {
      syncStatus();
      applyNow();
    },
  );

  const toggleApi = (apiId: string): void => {
    if (!allowed.value || !source.apis?.[apiId]) return;
    const next = mockedIds.value.includes(apiId)
      ? mockedIds.value.filter((id) => id !== apiId)
      : [...mockedIds.value, apiId];
    applySelection(next);
  };

  const applySelection = (next: string[]): void => {
    mockedIds.value = next;
    if (!storageKey.value) {
      status.value = next.length ? 'memory' : 'idle';
    } else if (!next.length) {
      clearRuntimeMockSnapshot(storageKey.value);
      status.value = 'idle';
    } else {
      status.value = writeRuntimeMockSnapshot(storageKey.value, next) ? 'saved' : 'memory';
    }
    applyNow();
  };

  const apiOptions = computed<RuntimeMockApiOption[]>(() => {
    const definitions = source.apis || {};
    return Object.values(definitions)
      .filter((definition) => definition?.sourceType === 'api')
      .map((definition) => ({
        id: definition.id,
        name: definition.name || definition.id,
        method: definition.method || 'GET',
        url: definition.url || '',
        mocked: allowed.value && mockedIds.value.includes(definition.id),
      }));
  });

  const mockableIds = computed(() =>
    Object.values(source.apis || {})
      .filter((definition) => definition?.sourceType === 'api')
      .map((definition) => definition.id),
  );

  const allMocked = computed(
    () => mockableIds.value.length > 0 && mockableIds.value.every((apiId) => mockedIds.value.includes(apiId)),
  );

  const toggleAll = (): void => {
    if (!allowed.value) return;
    const ids = mockableIds.value;
    if (!ids.length) return;
    const next = allMocked.value
      ? mockedIds.value.filter((id) => !ids.includes(id))
      : Array.from(new Set([...mockedIds.value, ...ids]));
    applySelection(next);
  };

  onBeforeUnmount(() => {
    dataStore.setRuntimeMocks({});
  });

  return {
    allowed,
    apiOptions,
    status,
    allMocked,
    toggleApi,
    toggleAll,
  };
}
