import { defineComponent, reactive, ref, onMounted } from 'vue';
import { ElButton, ElMessage, ElMessageBox, ElSpace, ElTag } from 'element-plus';
import Plus from '~icons/lucide/plus';
import Edit from '~icons/lucide/pencil';
import Delete from '~icons/lucide/trash-2';
import Lock from '~icons/lucide/lock';
import type { RoleItem } from '@free-code/types';
import { getRoleListApi, deleteRoleApi } from '@/api';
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
        list.value = await getRoleListApi();
      } catch {
        // 传输层错误已由 errorMessageResponseInterceptor 提示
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
      try {
        await deleteRoleApi(row.id);
        ElMessage.success('已删除');
        load();
      } catch {
        // 传输层错误已由 errorMessageResponseInterceptor 提示
      }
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

    // Page 自带 gap:10px，用 important 覆盖为 12px；高度 / flex 列布局由 Page 自身提供
    return () => (
      <Page class="gap-3!">
        <Card class="flex-1 min-h-0" padding="16px">
          <VxeGridWrap columns={columns} data={list.value} loading={loading.value} autoHeight>
            {{
              'grid-header': () => (
                <div class="flex w-full items-center gap-2">
                  <span class="text-[15px] font-semibold text-foreground-emphasis">角色管理</span>
                  <span class="text-xs text-foreground-secondary">共 {list.value.length} 个</span>
                  <div class="flex-1" />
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
