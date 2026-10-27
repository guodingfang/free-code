import { defineComponent } from 'vue';
import { Card, Page, SearchForm } from '@free-code/ui';
import DataSourceFormDialog from './components/DataSourceFormDialog';
import DataSourceTable from './components/DataSourceTable';
import { useDataSourceList } from './composables/useDataSourceList';
import { pageClass, tableCardClass } from './styles';

export default defineComponent({
  name: 'DataSourceManage',
  setup() {
    const dataSourceList = useDataSourceList();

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
            actions={dataSourceList.actions}
            moduleName={dataSourceList.moduleName}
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
          onSaved={dataSourceList.load}
        />
      </Page>
    );
  },
});
