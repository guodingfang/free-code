import { defineComponent, reactive, ref, onMounted, computed } from 'vue';
import { ElButton, ElMessage, ElMessageBox, ElSpace, ElTag } from 'element-plus';
import { Plus } from '@element-plus/icons-vue';
import type { ModuleItem, ModuleVariable, ModuleVariableType } from '@free-code/types';
import { deleteVariableApi, getModuleListApi, getVariableListApi } from '@/api';
import { VxeGridWrap, TableGrid, type ITableColumn } from '@free-code/plugins/vxe-grid';
import { Card, Page, Pagination, SearchForm, type FormSchemaItem } from '@free-code/ui';
import VariableFormDialog from './components/VariableFormDialog';

const STATUS_LABEL: Record<string, string> = { enabled: '启用', disabled: '停用' };
const STATUS_TAG: Record<string, 'success' | 'info'> = { enabled: 'success', disabled: 'info' };

const VALUE_TYPE_LABEL: Record<string, string> = {
  string: '字符串',
  number: '数字',
  boolean: '布尔',
  object: '对象',
};
const VALUE_TYPE_TAG: Record<ModuleVariableType, 'primary' | 'warning' | 'success' | 'info'> = {
  string: 'primary',
  number: 'warning',
  boolean: 'success',
  object: 'info',
};

/** 值展示：object → 缩进 JSON，boolean → true/false，其余原样 */
const formatValue = (variable: ModuleVariable): string => {
  if (variable.value === null || variable.value === undefined || variable.value === '') return '—';
  if (variable.valueType === 'object' && typeof variable.value === 'object') return JSON.stringify(variable.value);
  return String(variable.value);
};

/** 模块变量管理页（模块级变量注册中心，供编辑器「从模块导入」跨页面复用） */
export default defineComponent({
  name: 'VariableManage',
  setup() {
    const loading = ref(false);
    const list = ref<ModuleVariable[]>([]);
    const modules = ref<ModuleItem[]>([]);

    const pagination = reactive({ page: 1, total: 0, pageSize: 10 });

    const searchForm = reactive({ keyword: '', moduleIds: [] as string[], valueType: '' as ModuleVariableType | '' });

    const dialogVisible = ref(false);
    const editing = ref<ModuleVariable | null>(null);

    const moduleName = (id?: string | null): string => {
      if (!id) return '—';
      return modules.value.find((module) => module.id === id)?.name || id;
    };

    const load = async () => {
      loading.value = true;
      try {
        const { list: variableList, total } = await getVariableListApi({
          ...searchForm,
          page: pagination.page,
          pageSize: pagination.pageSize,
        });
        list.value = variableList;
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

    const openEdit = (row: ModuleVariable) => {
      editing.value = row;
      dialogVisible.value = true;
    };

    const handleDelete = async (row: ModuleVariable) => {
      try {
        await ElMessageBox.confirm(`确定删除模块变量「${row.name}」吗？`, '删除确认', { type: 'warning' });
      } catch {
        return;
      }
      try {
        await deleteVariableApi(row.id);
        ElMessage.success('已删除');
        load();
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      }
    };

    /**
     * 搜索项 schema：模块是 onMounted 里异步拉回来的，所以必须是 computed ——
     * 原先用 reactive 在 setup 里一次性建好，「所属模块」下拉只会在模块还没加载时
     * 算一次，结果永远只剩下一个「全部」。default 写死空串（而不是读 searchForm 当前值），
     * 否则重新计算后 SearchForm 的「重置」会把当前值当成默认值。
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
          placeholder: '搜索变量编码/名称',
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
        label: '值类型',
        value: 'valueType',
        default: '',
        type: 'select',
        width: '130px',
        options: [
          { label: '字符串', value: 'string' },
          { label: '数字', value: 'number' },
          { label: '布尔', value: 'boolean' },
          { label: '对象', value: 'object' },
        ],
        props: {
          clearable: true,
          placeholder: '全部类型',
        },
        change: onSearch,
      },
    ]);

    const columns: ITableColumn[] = [
      { field: 'code', title: '变量编码', width: 150 },
      { field: 'name', title: '变量名称', width: 140 },
      { field: 'moduleIds', title: '所属模块', width: 150, slots: { default: 'moduleIds' } },
      { field: 'valueType', title: '值类型', width: 90, slots: { default: 'valueType' } },
      { field: 'value', title: '默认值', minWidth: 160, align: 'left', slots: { default: 'value' } },
      { field: 'status', title: '状态', width: 90, slots: { default: 'status' } },
      { field: 'description', title: '描述', minWidth: 140, align: 'left', slots: { default: 'description' } },
      { field: 'updatedAt', title: '更新时间', width: 175 },
      { field: 'action', title: '操作', width: 140, fixed: 'right', slots: { default: 'action' } },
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

    // Page 自带 gap:10px，用 important 覆盖为 12px；高度 / flex 列布局由 Page 自身提供
    return () => (
      <Page
        class="gap-3!"
        v-slots={{
          header: () => (
            <Card padding="16px">
              <SearchForm title="页面变量" modelValue={searchForm} schema={searchProps.value} onSearch={onSearch} />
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
                  新建变量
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
                    valueType: ({ row }: any) => (
                      <ElTag size="small" type={VALUE_TYPE_TAG[row.valueType] || 'info'}>
                        {VALUE_TYPE_LABEL[row.valueType] || row.valueType}
                      </ElTag>
                    ),
                    value: ({ row }: any) => <span class="text-left font-mono text-[12px]">{formatValue(row)}</span>,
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

        <VariableFormDialog
          v-model={dialogVisible.value}
          variable={editing.value}
          modules={modules.value}
          onSaved={load}
        />
      </Page>
    );
  },
});
