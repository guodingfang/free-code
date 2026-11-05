import { defineComponent, ref } from 'vue';
import { ElMessage, ElMessageBox, ElTag } from 'element-plus';
import Pencil from '~icons/lucide/pencil';
import Lock from '~icons/lucide/lock';
import Plus from '~icons/lucide/plus';
import ShieldCheck from '~icons/lucide/shield-check';
import Trash2 from '~icons/lucide/trash-2';
import type { RoleItem } from '@free-code/types';
import { getRoleListApi, deleteRoleApi } from '@/api';
import type { ITableColumn } from '@free-code/plugins/vxe-grid';
import { Button } from '@free-code/ui';
import { ClampText, CountText, DateTimeText, ListPage, RowTitle, useListQuery } from '@/components/list';
import EmptyState from '@/components/EmptyState';
import RoleFormDialog from './components/RoleFormDialog';
import MenuPermissionDialog from './components/MenuPermissionDialog';

const columns: ITableColumn[] = [
  { field: 'name', title: '角色', minWidth: 220, align: 'left', slots: { default: 'name' } },
  { field: 'description', title: '描述', minWidth: 240, align: 'left', slots: { default: 'description' } },
  { field: 'permCount', title: '权限', width: 110, slots: { default: 'permCount' } },
  { field: 'createdAt', title: '创建时间', width: 140, slots: { default: 'createdAt' } },
  { field: 'action', title: '操作', width: 220, fixed: 'right', slots: { default: 'action' } },
];

export default defineComponent({
  name: 'RoleManage',
  setup() {
    // 角色接口不分页，整表返回后由 useListQuery 统一维护 loading / 重载
    const roleList = useListQuery<RoleItem, Record<string, never>>({
      fetcher: async () => {
        const rows = await getRoleListApi();
        return { list: rows, total: rows.length };
      },
      initialQuery: () => ({}),
    });

    const roleFormVisible = ref(false);
    const roleFormRole = ref<RoleItem | null>(null);

    const permVisible = ref(false);
    const permRole = ref<RoleItem | null>(null);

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
        roleList.load();
      } catch {
        // 传输层错误已由 errorMessageResponseInterceptor 提示
      }
    };

    return () => (
      <ListPage
        title="角色管理"
        description="角色决定账号可见的菜单与操作权限"
        icon={ShieldCheck}
        count={roleList.list.value.length}
        countLabel="个角色"
        loading={roleList.loading.value}
        columns={columns}
        data={roleList.list.value}
        cellSlots={{
          name: ({ row }: any) => <RowTitle icon={ShieldCheck} title={row.name} subtitle={row.code} />,
          description: ({ row }: any) => <ClampText value={row.description} />,
          permCount: ({ row }: any) =>
            row.menuCodes.includes('*') ? (
              <ElTag type="danger" size="small">
                全部权限
              </ElTag>
            ) : (
              <CountText value={row.menuCodes.length} unit="项" />
            ),
          createdAt: ({ row }: any) => <DateTimeText value={row.createdAt} />,
          action: ({ row }: any) => (
            <span class="inline-flex items-center gap-3">
              <Button size="small" link type="primary" onClick={() => openPerm(row)}>
                <Lock />
                权限
              </Button>
              <Button size="small" link onClick={() => openEdit(row)}>
                <Pencil />
                编辑
              </Button>
              <Button size="small" link type="danger" onClick={() => handleDelete(row)}>
                <Trash2 />
                删除
              </Button>
            </span>
          ),
          empty: () => <EmptyState description="暂无角色" hint="点击「新建角色」创建并分配菜单权限" />,
        }}
      >
        {{
          actions: () => (
            <Button type="primary" onClick={openCreate}>
              <Plus />
              新建角色
            </Button>
          ),
          default: () => (
            <>
              <RoleFormDialog v-model={roleFormVisible.value} role={roleFormRole.value} onSaved={roleList.load} />
              <MenuPermissionDialog v-model={permVisible.value} role={permRole.value} onSaved={roleList.load} />
            </>
          ),
        }}
      </ListPage>
    );
  },
});
