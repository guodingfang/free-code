import { defineComponent } from 'vue';
import { Card, Page, SearchForm } from '@free-code/ui';
import { openEditor } from '@/utils/open';
import NewPageDialog from './components/NewPageDialog';
import PageDetailDialog from './components/PageDetailDialog';
import PageTable from './components/PageTable';
import VersionHistoryDialog from './components/VersionHistoryDialog';
import { usePageList } from './composables/usePageList';
import { pageClass, tableCardClass } from './styles';

export default defineComponent({
  name: 'PageManage',
  setup() {
    const pageList = usePageList();

    return () => (
      <Page
        class={pageClass}
        autoContentHeight={true}
        v-slots={{
          header: () => (
            <Card padding="16px">
              <SearchForm
                title="页面管理"
                modelValue={pageList.searchForm}
                schema={pageList.searchProps}
                onSearch={pageList.onSearch}
              />
            </Card>
          ),
        }}
      >
        <Card class={tableCardClass} padding="16px">
          <PageTable
            rows={pageList.list.value}
            loading={pageList.loading.value}
            pagination={pageList.pagination}
            actions={pageList.actions}
            onCreate={() => {
              pageList.newDialogVisible.value = true;
            }}
            onPageChange={(page: number, pageSize: number) => {
              pageList.pagination.page = page;
              pageList.pagination.pageSize = pageSize;
              pageList.load();
            }}
          />
        </Card>

        <NewPageDialog
          v-model={pageList.newDialogVisible.value}
          modules={pageList.modules.value}
          onCreated={(id: string) => {
            openEditor(id);
            pageList.load();
          }}
        />
        <VersionHistoryDialog
          v-model={pageList.versionDialogVisible.value}
          pageId={pageList.versionDialogPageId.value}
          onRolledBack={pageList.load}
        />
        <PageDetailDialog
          v-model={pageList.detailVisible.value}
          page={pageList.detailPage.value}
          modules={pageList.modules.value}
          onSaved={pageList.load}
        />
      </Page>
    );
  },
});
