import { defineComponent, reactive, ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { ElButton, ElMessage, ElMessageBox, ElSpace, ElTag } from 'element-plus';
import { Back, Delete, RefreshLeft } from '@element-plus/icons-vue';
import { css } from '@emotion/css';
import type { PageMeta } from '@free-code/types';
import { getPageList, restorePage, hardDeletePage } from '@/api/page';
import { VxeGridWrap, TableGrid, type ITableColumn } from '@free-code/plugins/vxe-grid';
import { useUserStore } from '@free-code/store';
import { Card, Page, Pagination, SearchForm, type FormSchemaItem } from '@free-code/ui';

const STATUS_LABEL: Record<string, string> = { draft: '草稿', published: '已发布', offline: '已下线' };

export default defineComponent({
  name: 'PageTrash',
  setup() {
    const router = useRouter();
    const userStore = useUserStore();

    const loading = ref(false);
    const list = ref<PageMeta[]>([]);

    // 分页数据（Pagination 组件模型，唯一数据源）
    const pagination = reactive({ page: 1, total: 0, pageSize: 10 });

    // 搜索表单（SearchForm 封装，schema 驱动，只存查询字段）
    const searchForm = reactive({ keyword: '' });

    const load = async () => {
      loading.value = true;
      try {
        const response = await getPageList({
          ...searchForm,
          deleted: true,
          page: pagination.page,
          pageSize: pagination.pageSize,
        });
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
        label: '页面名称',
        value: 'keyword',
        default: searchForm.keyword,
        type: 'input',
        width: '220px',
        props: {
          clearable: true,
          placeholder: '搜索页面名称',
          onKeydown: (event: KeyboardEvent) => {
            if (event.key === 'Enter') onSearch();
          },
        },
      },
    ]);

    const handleRestore = async (row: PageMeta) => {
      const response = await restorePage(row.id, userStore.name);
      if (response.code !== 0) {
        ElMessage.error(response.message);
        return;
      }
      ElMessage.success('已恢复');
      load();
    };

    const handleHardDelete = async (row: PageMeta) => {
      try {
        await ElMessageBox.confirm(`彻底删除「${row.name}」后不可恢复，确定继续吗？`, '彻底删除', {
          type: 'error',
          confirmButtonText: '彻底删除',
        });
      } catch {
        return;
      }
      const response = await hardDeletePage(row.id, userStore.name);
      if (response.code !== 0) {
        ElMessage.error(response.message);
        return;
      }
      ElMessage.success('已彻底删除');
      load();
    };

    const columns: ITableColumn[] = [
      { field: 'name', title: '页面名称', minWidth: 180, align: 'left' },
      { field: 'status', title: '状态', width: 100, slots: { default: 'status' } },
      { field: 'version', title: '版本', width: 80 },
      { field: 'deletedAt', title: '删除时间', width: 175 },
      { field: 'action', title: '操作', width: 180, fixed: 'right', slots: { default: 'action' } },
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
                <ElButton link onClick={() => router.push('/admin/pages')}>
                  <Back />
                  返回页面管理
                </ElButton>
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
                    status: ({ row }: any) => <ElTag size="small">{STATUS_LABEL[row.status]}</ElTag>,
                    action: ({ row }: any) => (
                      <ElSpace>
                        <ElButton size="small" link type="success" onClick={() => handleRestore(row)}>
                          <RefreshLeft />
                          恢复
                        </ElButton>
                        <ElButton size="small" link type="danger" onClick={() => handleHardDelete(row)}>
                          <Delete />
                          彻底删除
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
