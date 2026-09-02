import { defineComponent, reactive, ref, onMounted } from 'vue';
import { ElButton, ElMessage, ElMessageBox, ElSpace, ElTag } from 'element-plus';
import { css } from '@emotion/css';
import type { ComponentAsset, ComponentStatus, ComponentVisibility, ModuleItem } from '@free-code/types';
import { deleteComponent, getComponentList, updateComponentStatus } from '@/api/component';
import { getModuleList } from '@/api/module';
import { VxeGridWrap, TableGrid, type ITableColumn } from '@free-code/plugins/vxe-grid';
import { Card, Page, Pagination, SearchForm, type FormSchemaItem } from '@free-code/ui';
import ComponentFormDialog from './components/ComponentFormDialog';

const STATUS_LABEL: Record<string, string> = {
  draft: '草稿',
  published: '已发布',
  offline: '已下线',
  deprecated: '已废弃',
};
const STATUS_TAG: Record<ComponentStatus, 'warning' | 'success' | 'info' | 'danger'> = {
  draft: 'warning',
  published: 'success',
  offline: 'info',
  deprecated: 'danger',
};

const VISIBILITY_LABEL: Record<ComponentVisibility, string> = {
  platform: '平台内置',
  shared: '团队共享',
  module: '模块私有',
};
const VISIBILITY_TAG: Record<ComponentVisibility, 'danger' | 'warning' | 'primary'> = {
  platform: 'danger',
  shared: 'warning',
  module: 'primary',
};

/** 组合组件管理页（组件仅由编辑器「存为组合组件」创建，管理端只做元数据 + 状态机动作 + 删除） */
export default defineComponent({
  name: 'ComponentManage',
  setup() {
    const loading = ref(false);
    const list = ref<ComponentAsset[]>([]);
    const modules = ref<ModuleItem[]>([]);

    const pagination = reactive({ page: 1, total: 0, pageSize: 10 });
    const searchForm = reactive({ keyword: '', moduleId: '', status: '' as ComponentStatus | '' });

    const dialogVisible = ref(false);
    const editing = ref<ComponentAsset | null>(null);

    const moduleName = (id?: string | null): string => {
      if (!id) return '—';
      return modules.value.find((m) => m.id === id)?.name || id;
    };

    const load = async () => {
      loading.value = true;
      try {
        const res = await getComponentList({ ...searchForm, page: pagination.page, pageSize: pagination.pageSize });
        if (res.code !== 0) {
          ElMessage.error(res.message);
          return;
        }
        list.value = res.data.list;
        pagination.total = res.data.total;
      } finally {
        loading.value = false;
      }
    };

    const onSearch = () => {
      pagination.page = 1;
      load();
    };

    const openEdit = (row: ComponentAsset) => {
      editing.value = row;
      dialogVisible.value = true;
    };

    /** 按状态机显示动作按钮：draft→发布；published→下线/废弃；offline→发布/废弃；deprecated 无动作 */
    const statusActions = (row: ComponentAsset) => {
      const items: { label: string; type: 'primary' | 'warning' | 'danger'; action: () => void }[] = [];
      if (row.status === 'draft' || row.status === 'offline') {
        items.push({
          label: '发布',
          type: 'primary',
          action: () => onStatus(row, 'published', `发布「${row.name}」？发布后版本 +1，编辑器可拖入使用。`),
        });
      }
      if (row.status === 'published') {
        items.push({
          label: '下线',
          type: 'warning',
          action: () => onStatus(row, 'offline', `下线「${row.name}」？下线后编辑器不再可拖入。`),
        });
      }
      if (row.status === 'published' || row.status === 'offline') {
        items.push({
          label: '废弃',
          type: 'danger',
          action: () => onStatus(row, 'deprecated', `废弃「${row.name}」？废弃为终态，不可恢复。`),
        });
      }
      return items;
    };

    const onStatus = async (row: ComponentAsset, status: ComponentStatus, confirmText: string) => {
      try {
        await ElMessageBox.confirm(confirmText, '状态变更确认', { type: 'warning' });
      } catch {
        return;
      }
      const res = await updateComponentStatus(row.id, status);
      if (res.code !== 0) {
        ElMessage.error(res.message);
        return;
      }
      ElMessage.success('操作成功');
      load();
    };

    const handleDelete = async (row: ComponentAsset) => {
      try {
        await ElMessageBox.confirm(`确定删除组合组件「${row.name}」吗？`, '删除确认', { type: 'warning' });
      } catch {
        return;
      }
      const res = await deleteComponent(row.id);
      if (res.code !== 0) {
        ElMessage.error(res.message);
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
          placeholder: '搜索组件编码/名称',
          onKeydown: (e: KeyboardEvent) => {
            if (e.key === 'Enter') onSearch();
          },
        },
      },
      {
        label: '所属模块',
        value: 'moduleId',
        default: searchForm.moduleId,
        type: 'select',
        width: '180px',
        options: [{ label: '全部', value: 'all' }, ...modules.value.map((m) => ({ label: m.name, value: m.id }))],
        props: {
          clearable: true,
          filterable: true,
          placeholder: '全部',
        },
        change: onSearch,
      },
      {
        label: '状态',
        value: 'status',
        default: searchForm.status,
        type: 'select',
        width: '130px',
        options: [
          { label: '草稿', value: 'draft' },
          { label: '已发布', value: 'published' },
          { label: '已下线', value: 'offline' },
          { label: '已废弃', value: 'deprecated' },
        ],
        props: {
          clearable: true,
          placeholder: '全部状态',
        },
        change: onSearch,
      },
    ]);

    const columns: ITableColumn[] = [
      { field: 'code', title: '组件编码', width: 150 },
      { field: 'name', title: '组件名称', width: 150 },
      { field: 'moduleId', title: '所属模块', width: 150, slots: { default: 'moduleId' } },
      { field: 'visibility', title: '可见性', width: 100, slots: { default: 'visibility' } },
      { field: 'status', title: '状态', width: 90, slots: { default: 'status' } },
      { field: 'version', title: '版本', width: 70, align: 'center' },
      { field: 'updatedAt', title: '更新时间', width: 175 },
      { field: 'action', title: '操作', width: 220, fixed: 'right', slots: { default: 'action' } },
    ];

    onMounted(async () => {
      load();
      const res = await getModuleList({ page: 1, pageSize: 100 });
      if (res.code === 0) modules.value = res.data.list;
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
                    moduleId: ({ row }: any) => (
                      <ElTag size="small" type="primary">
                        {moduleName(row.moduleId)}
                      </ElTag>
                    ),
                    visibility: ({ row }: any) => (
                      <ElTag size="small" type={VISIBILITY_TAG[row.visibility] || 'info'}>
                        {VISIBILITY_LABEL[row.visibility] || row.visibility}
                      </ElTag>
                    ),
                    status: ({ row }: any) => (
                      <ElTag size="small" type={STATUS_TAG[row.status] || 'info'}>
                        {STATUS_LABEL[row.status] || row.status}
                      </ElTag>
                    ),
                    action: ({ row }: any) => (
                      <ElSpace>
                        <ElButton size="small" link type="primary" onClick={() => openEdit(row)}>
                          编辑
                        </ElButton>
                        {statusActions(row).map((item) => (
                          <ElButton size="small" link type={item.type} onClick={item.action}>
                            {item.label}
                          </ElButton>
                        ))}
                        {row.status !== 'published' && (
                          <ElButton size="small" link type="danger" onClick={() => handleDelete(row)}>
                            删除
                          </ElButton>
                        )}
                      </ElSpace>
                    ),
                  }}
                </TableGrid>
              ),
            }}
          </VxeGridWrap>
        </Card>

        <ComponentFormDialog v-model={dialogVisible.value} component={editing.value} modules={modules.value} onSaved={load} />
      </Page>
    );
  },
});
