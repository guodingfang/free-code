import { defineComponent, reactive, ref, onMounted } from 'vue';
import { ElButton, ElMessage, ElMessageBox, ElSpace } from 'element-plus';
import { Delete, Download } from '@element-plus/icons-vue';
import { css } from '@emotion/css';
import type { TemplateItem } from '@free-code/types';
import { getTemplateList, deleteTemplate, createPageFromTemplate } from '@/api/template';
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
        const response = await getTemplateList({ ...searchForm, page: pagination.page, pageSize: pagination.pageSize });
        if (response.code !== 0) {
          ElMessage.error(response.message);
          return;
        }
        list.value = response.data.list;
        pagination.total = response.data.total;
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
      const response = await createPageFromTemplate(row.id, userStore.name);
      if (response.code !== 0) {
        ElMessage.error(response.message);
        return;
      }
      ElMessage.success(`已基于模板创建「${response.data.name}」`);
      openEditor(response.data.id);
    };

    const handleDelete = async (row: TemplateItem) => {
      try {
        await ElMessageBox.confirm(`确定删除模板「${row.name}」吗？`, '删除确认', { type: 'warning' });
      } catch {
        return;
      }
      const response = await deleteTemplate(row.id, userStore.name);
      if (response.code !== 0) {
        ElMessage.error(response.message);
        return;
      }
      ElMessage.success('已删除');
      load();
    };

    const columns: ITableColumn[] = [
      { field: 'name', title: '模板名称', minWidth: 180, align: 'left' },
      { field: 'description', title: '描述', minWidth: 200, align: 'left' },
      { field: 'author', title: '作者', width: 110 },
      { field: 'createdAt', title: '创建时间', width: 175 },
      { field: 'action', title: '操作', width: 220, fixed: 'right', slots: { default: 'action' } },
    ];

    onMounted(load);

    return () => (
      <Page
        class={css({ height: '100%', display: 'flex', flexDirection: 'column', gap: '12px' })}
        v-slots={{
          header: () => (
            <Card padding="20px">
              <SearchForm modelValue={searchForm} schema={searchProps} onSearch={onSearch} />
            </Card>
          ),
        }}
      >
        <Card class={css({ flex: 1, minHeight: 0 })} padding="20px">
          <VxeGridWrap columns={columns} data={list.value} loading={loading.value} autoHeight>
            {{
              'grid-header': () => (
                <div class={css({ display: 'flex', alignItems: 'center', width: '100%' })}>
                  <div class={css({ color: 'var(--el-text-color-secondary)', fontSize: '12px' })}>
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
