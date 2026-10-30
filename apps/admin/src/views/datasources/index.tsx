import { defineComponent, ref } from 'vue';
import type { DataSource } from '@free-code/types';
import type { ModuleDataSourceDraft } from '@free-code/ai/drafts';
import { Card, Page, SearchForm } from '@free-code/ui';
import AiDataSourceAssistant from './components/AiDataSourceAssistant';
import DataSourceFormDialog from './components/DataSourceFormDialog';
import DataSourceTable from './components/DataSourceTable';
import { useDataSourceList } from './composables/useDataSourceList';
import { pageClass, tableCardClass } from './styles';
import type { DataSourceRowActions } from './types';

export default defineComponent({
  name: 'DataSourceManage',
  setup() {
    const dataSourceList = useDataSourceList();

    // AI 生成：先出草稿，再带着草稿打开新建表单（保存仍由用户确认）
    const aiVisible = ref(false);
    const aiAnchor = ref<HTMLElement | null>(null);
    const aiDraft = ref<ModuleDataSourceDraft | null>(null);

    /** 手动新建 / 编辑要清掉 AI 草稿，否则上一次的草稿会再次预填 */
    const actions: DataSourceRowActions = {
      create: () => {
        aiDraft.value = null;
        dataSourceList.actions.create();
      },
      edit: (row: DataSource) => {
        aiDraft.value = null;
        dataSourceList.actions.edit(row);
      },
      remove: (row: DataSource) => dataSourceList.actions.remove(row),
    };

    const handleAiApply = (draft: ModuleDataSourceDraft) => {
      dataSourceList.editing.value = null;
      aiDraft.value = draft;
      aiVisible.value = false;
      dataSourceList.dialogVisible.value = true;
    };

    return () => (
      <Page
        class={pageClass}
        v-slots={{
          header: () => (
            <Card padding="16px">
              <SearchForm
                title="数据源"
                modelValue={dataSourceList.searchForm}
                schema={dataSourceList.searchProps.value}
                onSearch={dataSourceList.onSearch}
              />
            </Card>
          ),
        }}
      >
        <Card class={tableCardClass} padding="16px">
          <DataSourceTable
            rows={dataSourceList.list.value}
            loading={dataSourceList.loading.value}
            pagination={dataSourceList.pagination}
            actions={actions}
            moduleName={dataSourceList.moduleName}
            onAiGenerate={(event: MouseEvent) => {
              aiAnchor.value = event.currentTarget as HTMLElement;
              aiVisible.value = true;
            }}
            onPageChange={(page: number, pageSize: number) => {
              dataSourceList.pagination.page = page;
              dataSourceList.pagination.pageSize = pageSize;
              dataSourceList.load();
            }}
          />
        </Card>

        <DataSourceFormDialog
          v-model={dataSourceList.dialogVisible.value}
          dataSource={dataSourceList.editing.value}
          modules={dataSourceList.modules.value}
          draft={aiDraft.value}
          onSaved={dataSourceList.load}
        />
        <AiDataSourceAssistant
          modelValue={aiVisible.value}
          onUpdate:modelValue={(visible: boolean) => (aiVisible.value = visible)}
          anchor={aiAnchor.value}
          existing={dataSourceList.list.value}
          modules={dataSourceList.modules.value}
          onApply={handleAiApply}
        />
      </Page>
    );
  },
});
