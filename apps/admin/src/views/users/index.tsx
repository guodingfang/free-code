import { defineComponent, onMounted, ref } from 'vue';
import { ElMessage, ElMessageBox, ElTag } from 'element-plus';
import Plus from '~icons/lucide/plus';
import Users from '~icons/lucide/users';
import type { RoleItem, UserItem } from '@free-code/types';
import { deleteUserApi, getRoleListApi, getUserListApi } from '@/api';
import type { ITableColumn } from '@free-code/plugins/vxe-grid';
import { Button } from '@free-code/ui';
import { DateTimeText, ListPage, MutedText, RowTitle, useListQuery } from '@/components/list';
import EmptyState from '@/components/EmptyState';
import UserFormDialog from './components/UserFormDialog';
import ResetPasswordDialog from './components/ResetPasswordDialog';

const columns: ITableColumn[] = [
  { field: 'username', title: '用户', minWidth: 200, align: 'left', slots: { default: 'username' } },
  { field: 'roles', title: '角色', minWidth: 200, align: 'left', slots: { default: 'roles' } },
  { field: 'status', title: '状态', width: 90, slots: { default: 'status' } },
  { field: 'createdAt', title: '创建时间', width: 140, slots: { default: 'createdAt' } },
  { field: 'action', title: '操作', width: 220, fixed: 'right', slots: { default: 'action' } },
];

export default defineComponent({
  name: 'UserManage',
  setup() {
    const roles = ref<RoleItem[]>([]);

    const userList = useListQuery<UserItem, { keyword: string }>({
      fetcher: (params) => getUserListApi(params),
      initialQuery: () => ({ keyword: '' }),
    });

    const userFormVisible = ref(false);
    const userFormUser = ref<UserItem | null>(null);
    const resetVisible = ref(false);
    const resetUser = ref<{ id: string; name: string } | null>(null);

    const roleNames = (roleIds: string[]): string[] =>
      roleIds.map((id) => roles.value.find((role) => role.id === id)?.name).filter(Boolean) as string[];

    const openCreate = () => {
      userFormUser.value = null;
      userFormVisible.value = true;
    };

    const openEdit = (row: UserItem) => {
      userFormUser.value = row;
      userFormVisible.value = true;
    };

    const openReset = (row: UserItem) => {
      resetUser.value = { id: row.id, name: row.nickname || row.username };
      resetVisible.value = true;
    };

    const handleDelete = async (row: UserItem) => {
      try {
        await ElMessageBox.confirm(`确定删除用户「${row.nickname || row.username}」吗？`, '删除确认', {
          type: 'warning',
        });
      } catch {
        return;
      }
      try {
        await deleteUserApi(row.id);
        ElMessage.success('已删除');
        userList.load();
      } catch {
        // 传输层错误已由 errorMessageResponseInterceptor 提示
      }
    };

    onMounted(async () => {
      try {
        roles.value = await getRoleListApi();
      } catch {
        // 传输层错误已由 errorMessageResponseInterceptor 提示
      }
    });

    return () => (
      <ListPage
        title="用户管理"
        description="系统账号与角色分配，禁用后无法登录"
        icon={Users}
        count={userList.pagination.total}
        countLabel="个用户"
        loading={userList.loading.value}
        query={userList.query}
        filters={[{ key: 'keyword', placeholder: '搜索用户名/昵称' }]}
        search={userList.search}
        reset={userList.reset}
        columns={columns}
        data={userList.list.value}
        pagination={userList.pagination}
        onPageChange={userList.changePage}
        cellSlots={{
          username: ({ row }: any) => <RowTitle icon={Users} title={row.username} subtitle={row.nickname} />,
          roles: ({ row }: any) => {
            const names = roleNames(row.roleIds ?? []);
            return names.length ? (
              <span class="flex flex-wrap items-center gap-1">
                {names.map((name) => (
                  <ElTag key={name} size="small" type="primary">
                    {name}
                  </ElTag>
                ))}
              </span>
            ) : (
              <MutedText value="未分配" />
            );
          },
          status: ({ row }: any) =>
            row.status === 1 ? (
              <ElTag type="success" size="small">
                启用
              </ElTag>
            ) : (
              <ElTag type="danger" size="small">
                禁用
              </ElTag>
            ),
          createdAt: ({ row }: any) => <DateTimeText value={row.createdAt} />,
          action: ({ row }: any) => (
            <span class="inline-flex items-center gap-3">
              <Button size="small" link type="primary" onClick={() => openEdit(row)}>
                编辑
              </Button>
              <Button size="small" link type="warning" onClick={() => openReset(row)}>
                重置密码
              </Button>
              <Button size="small" link type="danger" onClick={() => handleDelete(row)}>
                删除
              </Button>
            </span>
          ),
          empty: () => <EmptyState description="暂无用户" hint="点击「新建用户」创建系统账号" />,
        }}
      >
        {{
          actions: () => (
            <Button type="primary" onClick={openCreate}>
              <Plus />
              新建用户
            </Button>
          ),
          default: () => (
            <>
              <UserFormDialog
                v-model={userFormVisible.value}
                user={userFormUser.value}
                roles={roles.value}
                onSaved={userList.load}
              />
              <ResetPasswordDialog v-model={resetVisible.value} user={resetUser.value} onSaved={userList.load} />
            </>
          ),
        }}
      </ListPage>
    );
  },
});
