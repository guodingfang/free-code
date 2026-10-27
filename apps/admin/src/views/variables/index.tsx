import { defineComponent } from 'vue';
import { Card, Page, SearchForm } from '@free-code/ui';
import VariableFormDialog from './components/VariableFormDialog';
import VariableTable from './components/VariableTable';
import { useVariableList } from './composables/useVariableList';
import { pageClass, tableCardClass } from './styles';

/** 模块变量管理页（模块级变量注册中心，供编辑器「从模块导入」跨页面复用） */
export default defineComponent({
  name: 'VariableManage',
  setup() {
    const variableList = useVariableList();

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
            actions={variableList.actions}
            moduleName={variableList.moduleName}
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
          onSaved={variableList.load}
        />
      </Page>
    );
  },
});
