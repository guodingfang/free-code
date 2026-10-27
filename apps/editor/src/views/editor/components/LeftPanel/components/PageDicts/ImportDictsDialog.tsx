import { computed, defineComponent } from 'vue';
import { ElMessage } from 'element-plus';
import { usePageStore } from '@free-code/store';
import type { DictItem } from '@free-code/types';
import { getDictListApi } from '@/api';
import { ModuleImportDialog } from '@/components/moduleImport';
import { useModuleImport } from '@/composables/useModuleImport';

/**
 * 从模块导入字典到当前页面：
 * 每项独立选择「引用」或「快照」模式；已引用的项不可重复勾选。
 */
export default defineComponent({
  name: 'ImportDictsDialog',
  props: {
    modelValue: { type: Boolean, default: false },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const pageStore = usePageStore();

    const importer = useModuleImport<DictItem>({
      visible: () => props.modelValue,
      loadItems: async (moduleId) => (await getDictListApi(moduleId)).list,
      keyOf: (dict) => dict.dictType,
      /** 已导入为引用模式的 dictType 集合（不可重复导入） */
      referencedKeys: () =>
        new Set(
          (pageStore.dicts || []).filter((dict) => dict.source?.mode === 'reference').map((dict) => dict.dictType),
        ),
    });

    const rows = computed(() =>
      importer.items.value.map((dict) => ({
        key: dict.dictType,
        name: dict.dictTypeName,
        code: dict.dictType,
        tag: `${dict.items?.length || 0} 项`,
      })),
    );

    const handleImport = () => {
      const list = importer.checkedItems.value;
      if (!list.length) return;
      const module = importer.currentModule.value;
      let overlapped = 0;
      list.forEach((dict) => {
        if (pageStore.dicts?.some((pageDict) => pageDict.dictType === dict.dictType)) overlapped += 1;
        const mode = importer.getMode(dict.dictType);
        pageStore.upsertDict({
          dictType: dict.dictType,
          dictTypeName: dict.dictTypeName,
          description: (dict as any).remark || (dict as any).description,
          // 快照：条目一并复制进页面 JSON，之后与模块断开；引用：不落条目，运行时实时拉取
          ...(mode === 'snapshot' ? { items: dict.items || [] } : {}),
          source: { mode, moduleId: importer.moduleId.value, moduleCode: module?.code },
        });
      });
      ElMessage.success(`已导入 ${list.length} 个字典${overlapped ? `，覆盖 ${overlapped} 个` : ''}`);
      emit('update:modelValue', false);
    };

    return () => (
      <ModuleImportDialog
        modelValue={props.modelValue}
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
        title="从模块导入字典"
        modules={importer.modules.value}
        moduleId={importer.moduleId.value}
        rows={rows.value}
        loading={importer.loading.value}
        checked={importer.checked}
        countText={`共 ${importer.items.value.length} 个字典`}
        emptyText="该模块暂无字典"
        isReferenced={importer.isReferenced}
        getMode={importer.getMode}
        onToggle={(key: string, value: boolean) => {
          importer.checked[key] = value;
        }}
        onSetMode={importer.setMode}
        onModuleChange={importer.onModuleChange}
        onImport={handleImport}
      />
    );
  },
});
