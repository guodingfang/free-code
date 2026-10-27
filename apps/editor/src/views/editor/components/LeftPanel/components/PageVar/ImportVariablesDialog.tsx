import { computed, defineComponent } from 'vue';
import { ElMessage } from 'element-plus';
import { usePageStore } from '@free-code/store';
import type { ModuleVariable } from '@free-code/types';
import { VARIABLE_TYPE_LABEL } from '@free-code/utils';
import { getModuleVariablesApi } from '@/api';
import { ModuleImportDialog } from '@/components/moduleImport';
import { useModuleImport } from '@/composables/useModuleImport';

/**
 * 从模块导入变量到当前页面：
 * 每项独立选择「引用」或「快照」模式；已引用的项不可重复勾选。
 */
export default defineComponent({
  name: 'ImportVariablesDialog',
  props: {
    modelValue: { type: Boolean, default: false },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const pageStore = usePageStore();

    const importer = useModuleImport<ModuleVariable>({
      visible: () => props.modelValue,
      loadItems: async (moduleId) => (await getModuleVariablesApi(moduleId)).list,
      keyOf: (variable) => variable.id,
      /** 已导入为引用模式的变量 code 集合 */
      referencedKeys: () =>
        new Set(
          (pageStore.variables || [])
            .filter((variable) => variable.source?.mode === 'reference')
            .map((variable) => variable.name),
        ),
    });

    const rows = computed(() =>
      importer.items.value.map((variable) => ({
        key: variable.id,
        name: variable.name,
        code: variable.code,
        tag: VARIABLE_TYPE_LABEL[variable.valueType] || variable.valueType,
      })),
    );

    const handleImport = () => {
      const list = importer.checkedItems.value;
      if (!list.length) return;
      const module = importer.currentModule.value;
      let overlapped = 0;
      list.forEach((variable) => {
        if (pageStore.variables?.some((pageVariable) => pageVariable.name === variable.code)) overlapped += 1;
        pageStore.upsertVariable({
          name: variable.code,
          type: variable.valueType,
          defaultValue: variable.value,
          description: variable.description || '',
          source: { mode: importer.getMode(variable.id), moduleId: importer.moduleId.value, moduleCode: module?.code },
        });
      });
      ElMessage.success(`已导入 ${list.length} 条变量${overlapped ? `，覆盖 ${overlapped} 条` : ''}`);
      emit('update:modelValue', false);
    };

    return () => (
      <ModuleImportDialog
        modelValue={props.modelValue}
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
        title="从模块导入变量"
        modules={importer.modules.value}
        moduleId={importer.moduleId.value}
        rows={rows.value}
        loading={importer.loading.value}
        checked={importer.checked}
        countText={`共 ${importer.items.value.length} 条变量`}
        emptyText="该模块暂无已启用的变量"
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
