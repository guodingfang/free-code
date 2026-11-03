import { defineComponent } from 'vue';
import { useRouter } from 'vue-router';
import { ElSpace, ElTag } from 'element-plus';
import Plus from '~icons/lucide/plus';
import Rocket from '~icons/lucide/rocket';
import Trash2 from '~icons/lucide/trash-2';
import Settings2 from '~icons/lucide/settings-2';
import { TableGrid, VxeGridWrap } from '@free-code/plugins/vxe-grid';
import { PAGE_ENV_LABELS } from '@free-code/types';
import { Button, Card, Page, Pagination, SearchForm } from '@free-code/ui';
import EmptyState from '@/components/EmptyState';
import { openEditor } from '@/utils/open';
import NewPageDialog from './components/NewPageDialog';
import PublishDialog from './components/PublishDialog';
import { usePageList } from './composables/usePageList';
import { PAGE_ENV_TAG, STATUS_LABEL, STATUS_TAG, pageColumns } from './constants';

export default defineComponent({
  name: 'PageManage',
  setup() {
    const router = useRouter();
    const pageList = usePageList();

    return () => (
      <Page
        class="gap-3!"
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
        <Card class="flex-1 min-h-0" padding="16px">
          <VxeGridWrap
            columns={pageColumns}
            data={pageList.list.value}
            loading={pageList.loading.value}
            autoHeight
            // 与模块管理统一行高；vxe 不会在运行时响应 rowConfig 变化，改这里需要刷新页面
            options={{ rowConfig: { height: 40 } }}
          >
            {{
              'grid-header': () => (
                <div class="flex items-center gap-2">
                  <Button
                    type="primary"
                    onClick={() => {
                      pageList.newDialogVisible.value = true;
                    }}
                  >
                    <Plus />
                    新建页面
                  </Button>
                  <Button link type="warning" onClick={() => router.push('/admin/pages/trash')}>
                    <Trash2 />
                    回收站
                  </Button>
                </div>
              ),
              'grid-footer': () => (
                <Pagination
                  modelValue={pageList.pagination}
                  pageSizes={[10, 20, 50]}
                  layout="total, sizes, prev, pager, next, jumper"
                  onChange={(page: number, pageSize: number) => {
                    pageList.pagination.page = page;
                    pageList.pagination.pageSize = pageSize;
                    pageList.load();
                  }}
                />
              ),
              default: ({ dynamicColumns, dynamicData, dynamicOptions }: any) => (
                <TableGrid columns={dynamicColumns} tableData={dynamicData} gridOptions={dynamicOptions}>
                  {{
                    name: ({ row }: any) => (
                      <span class="block truncate text-[13px] font-medium text-foreground-emphasis" title={row.name}>
                        {row.name}
                      </span>
                    ),
                    description: ({ row }: any) => (
                      <span class="block truncate text-left text-foreground-secondary" title={row.description}>
                        {row.description || '—'}
                      </span>
                    ),
                    moduleName: ({ row }: any) =>
                      row.moduleName ? (
                        <ElTag size="small" type="primary">
                          {row.moduleName}
                        </ElTag>
                      ) : (
                        <span class="text-foreground-secondary">—</span>
                      ),
                    status: ({ row }: any) => (
                      <ElTag size="small" type={STATUS_TAG[row.status] as any}>
                        {STATUS_LABEL[row.status] || row.status}
                      </ElTag>
                    ),
                    version: ({ row }: any) => (
                      <span class="tabular-nums text-foreground-secondary">v{row.version}</span>
                    ),
                    publishInfo: ({ row }: any) => {
                      const pointers = pageList.envPointers.value[String(row.id)];
                      if (!pointers) {
                        return (
                          <span class="text-foreground-secondary">
                            {pageList.envPointersLoading.value ? '加载中…' : '—'}
                          </span>
                        );
                      }
                      if (!pointers.length) return <span class="text-foreground-secondary">未发布</span>;
                      return (
                        <span class="flex items-center gap-1 whitespace-nowrap">
                          {pointers.map((pointer) => (
                            <ElTag key={pointer.env} size="small" type={PAGE_ENV_TAG[pointer.env] as any}>
                              {PAGE_ENV_LABELS[pointer.env]} v{pointer.version}
                            </ElTag>
                          ))}
                        </span>
                      );
                    },
                    action: ({ row }: any) => (
                      <ElSpace size={4}>
                        <Button size="small" link type="primary" onClick={() => pageList.openDetail(row)}>
                          <Settings2 />
                          配置
                        </Button>
                        <Button
                          size="small"
                          link
                          type="success"
                          loading={pageList.preparingPublish.value === String(row.id)}
                          onClick={() => pageList.openPublish(row)}
                        >
                          <Rocket />
                          发布
                        </Button>
                        <Button
                          size="small"
                          link
                          type="danger"
                          v-auth="'pages.delete'"
                          onClick={() => pageList.remove(row)}
                        >
                          <Trash2 />
                          删除
                        </Button>
                      </ElSpace>
                    ),
                    empty: () => <EmptyState description="暂无页面" hint="调整搜索条件，或点击「新建页面」开始创建" />,
                  }}
                </TableGrid>
              ),
            }}
          </VxeGridWrap>
        </Card>

        <NewPageDialog
          v-model={pageList.newDialogVisible.value}
          modules={pageList.modules.value}
          onCreated={(id: string) => {
            openEditor(id);
            pageList.load();
          }}
        />

        <PublishDialog
          modelValue={pageList.publishDialogVisible.value}
          version={pageList.publishTarget.value?.version ?? null}
          envPointers={pageList.publishPointers.value}
          loading={pageList.publishing.value}
          onUpdate:modelValue={(value: boolean) => {
            pageList.publishDialogVisible.value = value;
          }}
          onConfirm={pageList.publish}
        />
      </Page>
    );
  },
});
