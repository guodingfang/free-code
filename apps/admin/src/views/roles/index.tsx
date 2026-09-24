import { defineComponent, reactive, ref, onMounted } from 'vue';
import { ElButton, ElMessage, ElMessageBox, ElSpace, ElTag } from 'element-plus';
import { Plus, Edit, Delete, Lock } from '@element-plus/icons-vue';
import { css } from '@emotion/css';
import type { RoleItem } from '@free-code/types';
import { getRoleList, deleteRole } from '@/api/role';
import { VxeGridWrap, TableGrid, type ITableColumn } from '@free-code/plugins/vxe-grid';
import { Card, Page } from '@free-code/ui';
import RoleFormDialog from './components/RoleFormDialog';
import MenuPermissionDialog from './components/MenuPermissionDialog';

export default defineComponent({
  name: 'RoleManage',
  setup() {
    const loading = ref(false);
    const list = ref<RoleItem[]>([]);

    // 新建/编辑弹窗（内容封装在 RoleFormDialog 中）
    const roleFormVisible = ref(false);
    const roleFormRole = ref<RoleItem | null>(null);

    // 权限弹窗
    const permVisible = ref(false);
    const permRole = ref<RoleItem | null>(null);

    const load = async () => {
      loading.value = true;
      try {
        const response = await getRoleList();
        if (response.code !== 0) {
          ElMessage.error(response.message);
          return;
        }
        list.value = response.data;
      } finally {
        loading.value = false;
      }
    };

    const openCreate = () => {
      roleFormRole.value = null;
      roleFormVisible.value = true;
    };

    const openEdit = (row: RoleItem) => {
      roleFormRole.value = row;
      roleFormVisible.value = true;
    };

    const openPerm = (row: RoleItem) => {
      permRole.value = row;
      permVisible.value = true;
    };

    const handleDelete = async (row: RoleItem) => {
      try {
        await ElMessageBox.confirm(`确定删除角色「${row.name}」吗？`, '删除确认', { type: 'warning' });
      } catch {
        return;
      }
      const response = await deleteRole(row.id);
      if (response.code !== 0) {
        ElMessage.error(response.message);
        return;
      }
      ElMessage.success('已删除');
      load();
    };

    const columns: ITableColumn[] = [
      { field: 'code', title: '角色编码', width: 120 },
      { field: 'name', title: '角色名称', width: 160 },
      { field: 'description', title: '描述', minWidth: 200, align: 'left' },
      { field: 'permCount', title: '权限', width: 100, slots: { default: 'permCount' } },
      { field: 'createdAt', title: '创建时间', width: 175 },
      { field: 'action', title: '操作', width: 200, fixed: 'right', slots: { default: 'action' } },
    ];

    onMounted(load);

    return () => (
      <Page class={css({ height: '100%', display: 'flex', flexDirection: 'column', gap: '12px' })}>
        <Card class={css({ flex: 1, minHeight: 0 })} padding="20px">
          <VxeGridWrap columns={columns} data={list.value} loading={loading.value} autoHeight>
            {{
              'grid-header': () => (
                <div
                  class={css({ display: 'flex', alignItems: 'center', gap: '12px', padding: '0 16px', width: '100%' })}
                >
                  <div class={css({ color: 'var(--el-text-color-secondary)' })}>共 {list.value.length} 个角色</div>
                  <div class={css({ flex: 1 })} />
                  <ElButton type="primary" onClick={openCreate}>
                    <Plus />
                    新建角色
                  </ElButton>
                </div>
              ),
              default: ({ dynamicColumns, dynamicData, dynamicOptions }: any) => (
                <TableGrid columns={dynamicColumns} tableData={dynamicData} gridOptions={dynamicOptions}>
                  {{
                    permCount: ({ row }: any) =>
                      row.menuCodes.includes('*') ? (
                        <ElTag type="danger" size="small">
                          全部权限
                        </ElTag>
                      ) : (
                        <span>{row.menuCodes.length} 项</span>
                      ),
                    action: ({ row }: any) => (
                      <ElSpace>
                        <ElButton size="small" link type="primary" onClick={() => openPerm(row)}>
                          <Lock />
                          权限
                        </ElButton>
                        <ElButton size="small" link onClick={() => openEdit(row)}>
                          <Edit />
                          编辑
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

        <RoleFormDialog v-model={roleFormVisible.value} role={roleFormRole.value} onSaved={load} />
        <MenuPermissionDialog v-model={permVisible.value} role={permRole.value} onSaved={load} />
      </Page>
    );
  },
});
