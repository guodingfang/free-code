import { defineComponent, reactive, ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { ElButton, ElMessage, ElMessageBox, ElSpace, ElTag } from 'element-plus';
import { Plus } from '@element-plus/icons-vue';
import { css } from '@emotion/css';
import type { ModuleItem, ModuleStatus } from '@free-code/types';
import { getModuleList, deleteModule } from '@/api/module';
import { VxeGridWrap, TableGrid, type ITableColumn } from '@free-code/plugins/vxe-grid';
import { Card, Page, Pagination, SearchForm, type FormSchemaItem } from '@free-code/ui';
import ModuleFormDialog from './components/ModuleFormDialog';

const STATUS_LABEL: Record<string, string> = { enabled: '启用', disabled: '停用' };
const STATUS_TAG: Record<ModuleStatus, 'success' | 'info'> = { enabled: 'success', disabled: 'info' };

export default defineComponent({
  name: 'ModuleManage',
  setup() {
    const router = useRouter();
    const loading = ref(false);
    const list = ref<ModuleItem[]>([]);

    // 分页数据（Pagination 组件模型，唯一数据源）
    const pagination = reactive({ page: 1, total: 0, pageSize: 10 });

    // 搜索表单（SearchForm 封装，schema 驱动，只存查询字段）
    const searchForm = reactive({ keyword: '', status: '' as ModuleStatus | '' });

    const dialogVisible = ref(false);

    const load = async () => {
      loading.value = true;
      try {
        const response = await getModuleList({ ...searchForm, page: pagination.page, pageSize: pagination.pageSize });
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

    const openCreate = () => {
      dialogVisible.value = true;
    };

    const openDetail = (row: ModuleItem) => {
      router.push(`/admin/modules/${row.id}`);
    };

    const handleDelete = async (row: ModuleItem) => {
      try {
        await ElMessageBox.confirm(`确定删除模块「${row.name}」吗？`, '删除确认', { type: 'warning' });
      } catch {
        return;
      }
      const response = await deleteModule(row.id);
      if (response.code !== 0) {
        ElMessage.error(response.message);
        return;
      }
      ElMessage.success('已删除');
      load();
    };

    const searchProps = reactive<FormSchemaItem[]>([
      {
        label: '编码/名称',
        value: 'keyword',
        default: searchForm.keyword,
        type: 'input',
        width: '220px',
        props: {
          clearable: true,
          placeholder: '搜索模块编码/名称',
          onKeydown: (event: KeyboardEvent) => {
            if (event.key === 'Enter') onSearch();
          },
        },
      },
      {
        label: '状态',
        value: 'status',
        default: searchForm.status,
        type: 'select',
        width: '130px',
        options: [
          { label: '启用', value: 'enabled' },
          { label: '停用', value: 'disabled' },
        ],
        props: {
          clearable: true,
          placeholder: '全部状态',
        },
        change: onSearch,
      },
    ]);

    const columns: ITableColumn[] = [
      { field: 'code', title: '模块编码', width: 140 },
      { field: 'name', title: '模块名称', width: 180 },
      { field: 'status', title: '状态', width: 90, slots: { default: 'status' } },
      { field: 'leader', title: '负责人', width: 120, slots: { default: 'leader' } },
      { field: 'description', title: '描述', minWidth: 200, align: 'left', slots: { default: 'description' } },
      { field: 'updatedAt', title: '更新时间', width: 175 },
      { field: 'action', title: '操作', width: 160, fixed: 'right', slots: { default: 'action' } },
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
                <ElButton type="primary" onClick={openCreate}>
                  <Plus />
                  新建模块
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
                    status: ({ row }: any) => (
                      <ElTag size="small" type={STATUS_TAG[row.status] || 'info'}>
                        {STATUS_LABEL[row.status] || row.status}
                      </ElTag>
                    ),
                    leader: ({ row }: any) => row.leader || '—',
                    description: ({ row }: any) => (
                      <span class={css({ textAlign: 'left' })}>{row.description || '—'}</span>
                    ),
                    action: ({ row }: any) => (
                      <ElSpace>
                        <ElButton size="small" link type="primary" onClick={() => openDetail(row)}>
                          配置
                        </ElButton>
                        <ElButton size="small" link type="danger" onClick={() => handleDelete(row)}>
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

        <ModuleFormDialog v-model={dialogVisible.value} onSaved={load} />
      </Page>
    );
  },
});
