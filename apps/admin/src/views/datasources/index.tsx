import { defineComponent, reactive, ref, onMounted, computed } from 'vue';
import { ElButton, ElMessage, ElMessageBox, ElSpace, ElTag } from 'element-plus';
import { Plus } from '@element-plus/icons-vue';
import type { DataSource, DataSourceStatus, ModuleItem } from '@free-code/types';
import { deleteDataSourceApi, getDataSourceListApi, getModuleListApi } from '@/api';
import { VxeGridWrap, TableGrid, type ITableColumn } from '@free-code/plugins/vxe-grid';
import { Card, Page, Pagination, SearchForm, type FormSchemaItem } from '@free-code/ui';
import DataSourceFormDialog from './components/DataSourceFormDialog';

const STATUS_LABEL: Record<string, string> = { enabled: '启用', disabled: '停用' };
const STATUS_TAG: Record<DataSourceStatus, 'success' | 'info'> = { enabled: 'success', disabled: 'info' };

const SOURCE_TYPE_LABEL: Record<string, string> = {
  api: 'HTTP 接口',
  static: '静态数据',
  expression: '自定义表达式',
  database: 'SQL 数据库',
};
const SOURCE_TYPE_TAG: Record<string, 'primary' | 'success' | 'warning' | 'info' | 'danger'> = {
  api: 'primary',
  static: 'info',
  expression: 'warning',
  database: 'success',
};

export default defineComponent({
  name: 'DataSourceManage',
  setup() {
    const loading = ref(false);
    const list = ref<DataSource[]>([]);
    const modules = ref<ModuleItem[]>([]);

    // 分页数据（Pagination 组件模型，唯一数据源）
    const pagination = reactive({ page: 1, total: 0, pageSize: 10 });

    // 搜索表单（SearchForm 封装，schema 驱动，只存查询字段）
    const searchForm = reactive({ keyword: '', moduleIds: [] as string[], status: '' as DataSourceStatus | '' });

    // 弹窗状态（内容封装在独立组件中）
    const dialogVisible = ref(false);
    const editing = ref<DataSource | null>(null);

    const moduleName = (id?: string | null): string => {
      if (!id) return '—';
      return modules.value.find((module) => module.id === id)?.name || id;
    };

    const load = async () => {
      loading.value = true;
      try {
        const { list: dataSourceList, total } = await getDataSourceListApi({
          ...searchForm,
          page: pagination.page,
          pageSize: pagination.pageSize,
        });
        list.value = dataSourceList;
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

    const openCreate = () => {
      editing.value = null;
      dialogVisible.value = true;
    };

    const openEdit = (row: DataSource) => {
      editing.value = row;
      dialogVisible.value = true;
    };

    const handleDelete = async (row: DataSource) => {
      try {
        await ElMessageBox.confirm(`确定删除数据源「${row.name}」吗？`, '删除确认', { type: 'warning' });
      } catch {
        return;
      }
      try {
        await deleteDataSourceApi(row.id);
        ElMessage.success('已删除');
        load();
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      }
    };

    /**
     * 搜索项 schema：模块是 onMounted 里异步拉回来的，所以必须是 computed ——
     * 在 setup 里一次性建好的话，「所属模块」下拉只会在模块还没加载时算一次，结果永远为空。
     * default 写死字面量（而不是读 searchForm 当前值），否则重新计算后 SearchForm 的「重置」
     * 会把当前值当成默认值。
     */
    const searchProps = computed<FormSchemaItem[]>(() => [
      {
        label: '编码/名称',
        value: 'keyword',
        default: '',
        type: 'input',
        width: '220px',
        props: {
          clearable: true,
          placeholder: '搜索数据源编码/名称',
          onKeydown: (event: KeyboardEvent) => {
            if (event.key === 'Enter') onSearch();
          },
        },
      },
      {
        label: '所属模块',
        value: 'moduleIds',
        default: [],
        type: 'select',
        width: '180px',
        options: modules.value.map((module) => ({ label: module.name, value: module.id })),
        props: {
          multiple: true,
          collapseTags: true,
          clearable: true,
          filterable: true,
          placeholder: '全部',
        },
        change: onSearch,
      },
      {
        label: '状态',
        value: 'status',
        default: '',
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
      { field: 'code', title: '数据源编码', width: 150 },
      { field: 'name', title: '数据源名称', width: 160 },
      { field: 'sourceType', title: '类型', width: 120, slots: { default: 'sourceType' } },
      { field: 'moduleIds', title: '所属模块', width: 160, slots: { default: 'moduleIds' } },
      { field: 'status', title: '状态', width: 90, slots: { default: 'status' } },
      { field: 'description', title: '描述', minWidth: 180, align: 'left', slots: { default: 'description' } },
      { field: 'updatedAt', title: '更新时间', width: 175 },
      { field: 'action', title: '操作', width: 160, fixed: 'right', slots: { default: 'action' } },
    ];

    onMounted(async () => {
      load();
      try {
        const { list: moduleList } = await getModuleListApi({ page: 1, pageSize: 100 });
        modules.value = moduleList;
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      }
    });

    // Page 自带 flex-column 与 gap:10px，gap-3 需要 ! 覆盖
    return () => (
      <Page
        class="gap-3!"
        v-slots={{
          header: () => (
            <Card padding="16px">
              <SearchForm title="数据源" modelValue={searchForm} schema={searchProps.value} onSearch={onSearch} />
            </Card>
          ),
        }}
      >
        <Card class="flex-1 min-h-0" padding="16px">
          <VxeGridWrap columns={columns} data={list.value} loading={loading.value} autoHeight>
            {{
              'grid-header': () => (
                <ElButton type="primary" onClick={openCreate}>
                  <Plus />
                  新建数据源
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
                    sourceType: ({ row }: any) => (
                      <ElTag size="small" type={SOURCE_TYPE_TAG[row.sourceType] || 'info'}>
                        {SOURCE_TYPE_LABEL[row.sourceType] || row.sourceType}
                      </ElTag>
                    ),
                    moduleIds: ({ row }: any) =>
                      row.moduleIds?.length ? (
                        <div class="flex flex-wrap items-center gap-1">
                          {row.moduleIds.map((id: string) => (
                            <ElTag key={id} size="small" type="primary">
                              {moduleName(id)}
                            </ElTag>
                          ))}
                        </div>
                      ) : (
                        <span>—</span>
                      ),
                    status: ({ row }: any) => (
                      <ElTag size="small" type={STATUS_TAG[row.status] || 'info'}>
                        {STATUS_LABEL[row.status] || row.status}
                      </ElTag>
                    ),
                    description: ({ row }: any) => <span class="text-left">{row.description || '—'}</span>,
                    action: ({ row }: any) => (
                      <ElSpace>
                        <ElButton size="small" link type="primary" onClick={() => openEdit(row)}>
                          编辑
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

        <DataSourceFormDialog
          v-model={dialogVisible.value}
          dataSource={editing.value}
          modules={modules.value}
          onSaved={load}
        />
      </Page>
    );
  },
});
