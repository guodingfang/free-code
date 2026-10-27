import { computed, defineComponent } from 'vue';
import { ElMessage } from 'element-plus';
import { usePageStore } from '@free-code/store';
import type { DataSource } from '@free-code/types';
import { getModuleDataSourcesApi } from '@/api';
import { ModuleImportDialog } from '@/components/moduleImport';
import { useModuleImport } from '@/composables/useModuleImport';

/**
 * 从模块数据源导入到当前页面：
 * 每项独立选择「引用」或「快照」模式；已引用的项不可重复勾选。
 */
export default defineComponent({
  name: 'ImportDataSourceDialog',
  props: {
    modelValue: { type: Boolean, default: false },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const pageStore = usePageStore();

    const importer = useModuleImport<DataSource>({
      visible: () => props.modelValue,
      loadItems: async (moduleId) => (await getModuleDataSourcesApi(moduleId)).list,
      keyOf: (dataSource) => dataSource.id,
      /** 已导入为引用模式的数据源 id 集合 */
      referencedKeys: () =>
        new Set(
          Object.values(pageStore.apis || {})
            .filter((api) => api.source?.mode === 'reference')
            .map((api) => api.id),
        ),
    });

    const rows = computed(() =>
      importer.items.value.map((dataSource) => ({
        key: dataSource.id,
        name: dataSource.name,
        code: dataSource.code,
        tag: dataSource.sourceType,
      })),
    );

    const handleImport = () => {
      const list = importer.checkedItems.value;
      if (!list.length) return;
      const module = importer.currentModule.value;
      let overlapped = 0;
      list.forEach((dataSource) => {
        if (pageStore.apis?.[dataSource.id]) overlapped += 1;
        pageStore.upsertApi({
          ...dataSource,
          description: dataSource.description,
          source: {
            mode: importer.getMode(dataSource.id),
            moduleId: importer.moduleId.value,
            moduleCode: module?.code,
          },
        });
      });
      ElMessage.success(`已导入 ${list.length} 条数据源${overlapped ? `，覆盖 ${overlapped} 条` : ''}`);
      emit('update:modelValue', false);
    };

    return () => (
      <ModuleImportDialog
        modelValue={props.modelValue}
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
        title="从模块导入数据源"
        modules={importer.modules.value}
        moduleId={importer.moduleId.value}
        rows={rows.value}
        loading={importer.loading.value}
        checked={importer.checked}
        countText={`共 ${importer.items.value.length} 条数据源`}
        emptyText="该模块暂无已启用的数据源"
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
