import { defineComponent, reactive, ref, onMounted } from 'vue';
import { ElButton, ElMessage, ElMessageBox, ElSpace } from 'element-plus';
import Delete from '~icons/lucide/trash-2';
import Download from '~icons/lucide/download';
import type { TemplateItem } from '@free-code/types';
import { getTemplateListApi, deleteTemplateApi, createPageFromTemplateApi } from '@/api';
import { VxeGridWrap, TableGrid, type ITableColumn } from '@free-code/plugins/vxe-grid';
import { useUserStore } from '@free-code/store';
import { openEditor } from '@/utils/open';
import { Card, Page, Pagination, SearchForm, type FormSchemaItem } from '@free-code/ui';

export default defineComponent({
  name: 'TemplateManage',
  setup() {
    const userStore = useUserStore();
    const loading = ref(false);
    const list = ref<TemplateItem[]>([]);

    // 分页数据（Pagination 组件模型，唯一数据源）
    const pagination = reactive({ page: 1, total: 0, pageSize: 10 });

    // 搜索表单（SearchForm 封装，schema 驱动，只存查询字段）
    const searchForm = reactive({ keyword: '' });

    const load = async () => {
      loading.value = true;
      try {
        const { list: templateList, total } = await getTemplateListApi({
          ...searchForm,
          page: pagination.page,
          pageSize: pagination.pageSize,
        });
        list.value = templateList;
        pagination.total = total;
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      } finally {
        loading.value = false;
      }
    };

    const onSearch = () => {
      pagination.page = 1;
      load();
    };

    const searchProps = reactive<FormSchemaItem[]>([
      {
        label: '模板名称',
        value: 'keyword',
        default: searchForm.keyword,
        type: 'input',
        width: '220px',
        props: {
          clearable: true,
          placeholder: '搜索模板名称',
          onKeydown: (event: KeyboardEvent) => {
            if (event.key === 'Enter') onSearch();
          },
        },
      },
    ]);

    const handleCreatePage = async (row: TemplateItem) => {
      try {
        const createdPage = await createPageFromTemplateApi(row.id, userStore.name);
        ElMessage.success(`已基于模板创建「${createdPage.name}」`);
        openEditor(createdPage.id);
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      }
    };

    const handleDelete = async (row: TemplateItem) => {
      try {
        await ElMessageBox.confirm(`确定删除模板「${row.name}」吗？`, '删除确认', { type: 'warning' });
      } catch {
        return;
      }
      try {
        await deleteTemplateApi(row.id, userStore.name);
        ElMessage.success('已删除');
        load();
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      }
    };

    const columns: ITableColumn[] = [
      { field: 'name', title: '模板名称', minWidth: 180, align: 'left' },
      { field: 'description', title: '描述', minWidth: 200, align: 'left' },
      { field: 'author', title: '作者', width: 110 },
      { field: 'createdAt', title: '创建时间', width: 175 },
      { field: 'action', title: '操作', width: 220, fixed: 'right', slots: { default: 'action' } },
    ];

    onMounted(load);

    // Page 自带 gap:10px，用 important 覆盖为 12px；高度 / flex 列布局由 Page 自身提供
    return () => (
      <Page
        class="gap-3!"
        v-slots={{
          header: () => (
            <Card padding="16px">
              <SearchForm title="页面模板" modelValue={searchForm} schema={searchProps} onSearch={onSearch} />
            </Card>
          ),
        }}
      >
        <Card class="flex-1 min-h-0" padding="16px">
          <VxeGridWrap columns={columns} data={list.value} loading={loading.value} autoHeight>
            {{
              'grid-header': () => (
                <div class="flex w-full items-center">
                  <div class="text-[12px] text-foreground-secondary">
                    提示：在页面管理中可对「已发布」页面执行「存模板」
                  </div>
                </div>
              ),
              'grid-footer': () => (
                <Pagination
                  modelValue={pagination}
                  pageSizes={[10, 20, 50]}
                  layout="total, sizes, prev, pager, next, jumper"
                  onChange={(page: number, pageSize: number) => {
                    pagination.page = page;
                    pagination.pageSize = pageSize;
                    load();
                  }}
                />
              ),
              default: ({ dynamicColumns, dynamicData, dynamicOptions }: any) => (
                <TableGrid columns={dynamicColumns} tableData={dynamicData} gridOptions={dynamicOptions}>
                  {{
                    action: ({ row }: any) => (
                      <ElSpace>
                        <ElButton size="small" link type="primary" onClick={() => handleCreatePage(row)}>
                          <Download />
                          用模板建页面
                        </ElButton>
                        <ElButton size="small" link type="danger" onClick={() => handleDelete(row)}>
                          <Delete />
                          删除
                        </ElButton>
                      </ElSpace>
                    ),
                  }}
                </TableGrid>
              ),
            }}
          </VxeGridWrap>
        </Card>
      </Page>
    );
  },
});
