import { computed, reactive, ref, shallowRef, watch } from 'vue';
import { usePageStore } from '@free-code/store';
import type { ModuleItem } from '@free-code/types';
import { getModulesApi } from '@/api';

export type ModuleImportMode = 'reference' | 'snapshot';

export interface UseModuleImportOptions<Item> {
  /** 弹窗是否可见（由调用方的 modelValue 派生） */
  visible: () => boolean;
  /** 按模块 id 拉取可导入资源 */
  loadItems: (moduleId: string) => Promise<Item[]>;
  /** 资源唯一键（用于勾选与去重） */
  keyOf: (item: Item) => string;
  /** 已以「引用」模式导入过的键集合（不可重复勾选） */
  referencedKeys: () => Set<string>;
}

/**
 * 三个「从模块导入」弹窗（字典 / 变量 / 数据源）共用的加载与选择逻辑：
 * 打开时拉模块列表 → 选中页面所属模块（或第一个）→ 拉该模块资源；
 * 资源列表维护勾选态与每项「引用 / 快照」模式。
 * 导入动作本身（写 store、提示文案）留在各弹窗，保持业务差异。
 */
export function useModuleImport<Item>(options: UseModuleImportOptions<Item>) {
  const pageStore = usePageStore();
  const modules = ref<ModuleItem[]>([]);
  const moduleId = ref('');
  // shallowRef：列表只整体替换，同时保留泛型 Item 不被 UnwrapRefSimple 改写
  const items = shallowRef<Item[]>([]);
  const loading = ref(false);
  const checked = reactive<Record<string, boolean>>({});
  const itemModes = reactive<Record<string, ModuleImportMode>>({});

  const clearSelection = () => {
    Object.keys(checked).forEach((key) => delete checked[key]);
    Object.keys(itemModes).forEach((key) => delete itemModes[key]);
  };

  const loadItems = async (sourceModuleId: string) => {
    clearSelection();
    if (!sourceModuleId) {
      items.value = [];
      return;
    }
    loading.value = true;
    try {
      items.value = await options.loadItems(sourceModuleId);
    } catch {
      // 传输层错误已由 errorMessageResponseInterceptor 提示，列表留空
    } finally {
      loading.value = false;
    }
  };

  const onModuleChange = (selectedModuleId: string) => {
    moduleId.value = selectedModuleId;
    loadItems(selectedModuleId);
  };

  watch(
    () => options.visible(),
    async (visible) => {
      if (!visible) return;
      try {
        const result = await getModulesApi();
        modules.value = result.list;
      } catch {
        // 传输层错误已由 errorMessageResponseInterceptor 提示：模块列表保持原样，下面的 preset 落空
      }
      const preset =
        pageStore.moduleId && modules.value.some((module) => module.id === pageStore.moduleId)
          ? pageStore.moduleId
          : modules.value[0]?.id || '';
      if (preset) onModuleChange(preset);
    },
  );

  const isReferenced = (key: string) => options.referencedKeys().has(key);
  const getMode = (key: string) => itemModes[key] || 'reference';
  const setMode = (key: string, mode: ModuleImportMode) => {
    itemModes[key] = mode;
  };

  const selectableList = computed(() => items.value.filter((item) => !isReferenced(options.keyOf(item))));
  const selectedCount = computed(() => selectableList.value.filter((item) => checked[options.keyOf(item)]).length);
  const allChecked = computed(
    () => selectableList.value.length > 0 && selectedCount.value === selectableList.value.length,
  );
  const toggleAll = (value: boolean) => selectableList.value.forEach((item) => (checked[options.keyOf(item)] = value));

  /** 勾选且未被引用过的资源（导入动作直接用它） */
  const checkedItems = computed(() =>
    items.value.filter((item) => checked[options.keyOf(item)] && !isReferenced(options.keyOf(item))),
  );

  const currentModule = computed(() => modules.value.find((module) => module.id === moduleId.value));

  return {
    modules,
    moduleId,
    items,
    loading,
    checked,
    itemModes,
    onModuleChange,
    isReferenced,
    getMode,
    setMode,
    selectableList,
    selectedCount,
    allChecked,
    toggleAll,
    checkedItems,
    currentModule,
  };
}
