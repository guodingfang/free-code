import { defineComponent, reactive, ref, onMounted } from 'vue';
import { ElButton, ElMessage, ElMessageBox, ElSpace, ElTag } from 'element-plus';
import { Plus } from '@element-plus/icons-vue';
import { css } from '@emotion/css';
import type { DictItem, ModuleItem } from '@free-code/types';
import { deleteDictApi, getDictListApi, getModuleListApi } from '@/api';
import { VxeGridWrap, TableGrid, type ITableColumn } from '@free-code/plugins/vxe-grid';
import { Card, Page, Pagination, SearchForm, type FormSchemaItem } from '@free-code/ui';
import DictFormDialog from './components/DictFormDialog';

export default defineComponent({
  name: 'DictManage',
  setup() {
    const loading = ref(false);
    const list = ref<DictItem[]>([]);
    const modules = ref<ModuleItem[]>([]);

    // 分页数据（Pagination 组件模型，唯一数据源）
    const pagination = reactive({ page: 1, total: 0, pageSize: 10 });

    // 搜索表单（SearchForm 封装，schema 驱动，只存查询字段）
    const searchForm = reactive({ keyword: '', moduleId: '' });

    // 弹窗状态（内容封装在独立组件中）
    const dictVisible = ref(false);
    const dictEdit = ref<DictItem | null>(null);

    const moduleName = (id?: string | null): string => {
      if (!id) return '全局';
      return modules.value.find((module) => module.id === id)?.name || id;
    };

    const load = async () => {
      loading.value = true;
      try {
        const { list: dictList, total } = await getDictListApi({
          ...searchForm,
          page: pagination.page,
          pageSize: pagination.pageSize,
        });
        list.value = dictList;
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
      dictEdit.value = null;
      dictVisible.value = true;
    };

    const openEdit = (row: DictItem) => {
      dictEdit.value = row;
      dictVisible.value = true;
    };

    const handleDelete = async (row: DictItem) => {
      try {
        await ElMessageBox.confirm(`确定删除字典「${row.dictTypeName}」吗？`, '删除确认', { type: 'warning' });
      } catch {
        return;
      }
      try {
        await deleteDictApi(row.id);
        ElMessage.success('已删除');
        load();
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      }
    };

    const searchProps = reactive<FormSchemaItem[]>([
      {
        label: '类型/名称',
        value: 'keyword',
        default: searchForm.keyword,
        type: 'input',
        width: '220px',
        props: {
          clearable: true,
          placeholder: '搜索字典类型/名称',
          onKeydown: (event: KeyboardEvent) => {
            if (event.key === 'Enter') onSearch();
          },
        },
      },
      {
        label: '所属模块',
        value: 'moduleId',
        default: searchForm.moduleId,
        type: 'select',
        width: '180px',
        options: [
          { label: '全部', value: 'all' },
          ...modules.value.map((module) => ({ label: module.name, value: module.id })),
        ],
        props: {
          clearable: true,
          filterable: true,
          placeholder: '全部',
        },
        change: onSearch,
      },
    ]);

    const columns: ITableColumn[] = [
      { field: 'dictType', title: '字典类型', width: 180 },
      { field: 'dictTypeName', title: '字典名称', width: 160 },
      { field: 'moduleId', title: '所属模块', width: 160, slots: { default: 'moduleId' } },
      { field: 'items', title: '条目数', width: 90, slots: { default: 'items' } },
      { field: 'remark', title: '备注', minWidth: 180, align: 'left', slots: { default: 'remark' } },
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
                  新建字典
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
                    moduleId: ({ row }: any) =>
                      row.moduleId ? (
                        <ElTag size="small" type="primary">
                          {moduleName(row.moduleId)}
                        </ElTag>
                      ) : (
                        <ElTag size="small" type="info">
                          全局
                        </ElTag>
                      ),
                    items: ({ row }: any) => (row.items?.length ?? 0),
                    remark: ({ row }: any) => (
                      <span class={css({ textAlign: 'left' })}>{row.remark || '—'}</span>
                    ),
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

        <DictFormDialog v-model={dictVisible.value} dict={dictEdit.value} modules={modules.value} onSaved={load} />
      </Page>
    );
  },
});
