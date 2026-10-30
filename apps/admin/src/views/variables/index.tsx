import { defineComponent, ref } from 'vue';
import type { ModuleVariable } from '@free-code/types';
import type { ModuleVariableDraft } from '@free-code/ai/drafts';
import { Card, Page, SearchForm } from '@free-code/ui';
import AiModuleVariableAssistant from './components/AiModuleVariableAssistant';
import VariableFormDialog from './components/VariableFormDialog';
import VariableTable from './components/VariableTable';
import { useVariableList } from './composables/useVariableList';
import { pageClass, tableCardClass } from './styles';
import type { VariableRowActions } from './types';

/** 模块变量管理页（模块级变量注册中心，供编辑器「从模块导入」跨页面复用） */
export default defineComponent({
  name: 'VariableManage',
  setup() {
    const variableList = useVariableList();

    // AI 生成：先出草稿，再带着草稿打开新建表单（保存仍由用户确认）
    const aiVisible = ref(false);
    const aiAnchor = ref<HTMLElement | null>(null);
    const aiDraft = ref<ModuleVariableDraft | null>(null);

    /** 手动新建 / 编辑要清掉 AI 草稿，否则上一次的草稿会再次预填 */
    const actions: VariableRowActions = {
      create: () => {
        aiDraft.value = null;
        variableList.actions.create();
      },
      edit: (row: ModuleVariable) => {
        aiDraft.value = null;
        variableList.actions.edit(row);
      },
      remove: (row: ModuleVariable) => variableList.actions.remove(row),
    };

    const handleAiApply = (draft: ModuleVariableDraft) => {
      variableList.editing.value = null;
      aiDraft.value = draft;
      aiVisible.value = false;
      variableList.dialogVisible.value = true;
    };

    return () => (
      <Page
        class={pageClass}
        v-slots={{
          header: () => (
            <Card padding="16px">
              <SearchForm
                title="页面变量"
                modelValue={variableList.searchForm}
                schema={variableList.searchProps.value}
                onSearch={variableList.onSearch}
              />
            </Card>
          ),
        }}
      >
        <Card class={tableCardClass} padding="16px">
          <VariableTable
            rows={variableList.list.value}
            loading={variableList.loading.value}
            pagination={variableList.pagination}
            actions={actions}
            moduleName={variableList.moduleName}
            onAiGenerate={(event: MouseEvent) => {
              aiAnchor.value = event.currentTarget as HTMLElement;
              aiVisible.value = true;
            }}
            onPageChange={(page: number, pageSize: number) => {
              variableList.pagination.page = page;
              variableList.pagination.pageSize = pageSize;
              variableList.load();
            }}
          />
        </Card>

        <VariableFormDialog
          v-model={variableList.dialogVisible.value}
          variable={variableList.editing.value}
          modules={variableList.modules.value}
          draft={aiDraft.value}
          onSaved={variableList.load}
        />
        <AiModuleVariableAssistant
          modelValue={aiVisible.value}
          onUpdate:modelValue={(visible: boolean) => (aiVisible.value = visible)}
          anchor={aiAnchor.value}
          existing={variableList.list.value}
          modules={variableList.modules.value}
          onApply={handleAiApply}
        />
      </Page>
    );
  },
});
