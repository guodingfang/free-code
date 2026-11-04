import { defineComponent, reactive, ref, onMounted } from 'vue';
import { ElMessage, ElMessageBox, ElSpace, ElTag } from 'element-plus';
import Plus from '~icons/lucide/plus';
import type { UserItem, RoleItem } from '@free-code/types';
import { deleteUserApi, getRoleListApi, getUserListApi } from '@/api';
import { VxeGridWrap, TableGrid, type ITableColumn } from '@free-code/plugins/vxe-grid';
import { Button, Card, Page, Pagination, SearchForm, type FormSchemaItem } from '@free-code/ui';
import UserFormDialog from './components/UserFormDialog';
import ResetPasswordDialog from './components/ResetPasswordDialog';

export default defineComponent({
  name: 'UserManage',
  setup() {
    const loading = ref(false);
    const list = ref<UserItem[]>([]);
    const roles = ref<RoleItem[]>([]);

    // 分页数据（Pagination 组件模型，唯一数据源）
    const pagination = reactive({ page: 1, total: 0, pageSize: 10 });

    // 搜索表单（SearchForm 封装，schema 驱动，只存查询字段）
    const searchForm = reactive({ keyword: '' });

    // 弹窗状态（内容封装在独立组件中）
    const userFormVisible = ref(false);
    const userFormUser = ref<UserItem | null>(null);
    const resetVisible = ref(false);
    const resetUser = ref<{ id: string; name: string } | null>(null);

    const roleName = (roleIds: string[]): string =>
      roleIds
        .map((id) => roles.value.find((role) => role.id === id)?.name)
        .filter(Boolean)
        .join(', ');

    const load = async () => {
      loading.value = true;
      try {
        const response = await getUserListApi({ ...searchForm, page: pagination.page, pageSize: pagination.pageSize });
        list.value = response.list;
        pagination.total = response.total;
      } catch {
        // 传输层错误已由 errorMessageResponseInterceptor 提示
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
        label: '用户名/昵称',
        value: 'keyword',
        default: searchForm.keyword,
        type: 'input',
        width: '220px',
        props: {
          clearable: true,
          placeholder: '搜索用户名/昵称',
          onKeydown: (event: KeyboardEvent) => {
            if (event.key === 'Enter') onSearch();
          },
        },
      },
    ]);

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
        load();
      } catch {
        // 传输层错误已由 errorMessageResponseInterceptor 提示
      }
    };

    const columns: ITableColumn[] = [
      { field: 'username', title: '用户名', width: 140 },
      { field: 'nickname', title: '昵称', width: 160 },
      { field: 'roles', title: '角色', minWidth: 180, align: 'left', slots: { default: 'roles' } },
      { field: 'status', title: '状态', width: 90, slots: { default: 'status' } },
      { field: 'createdAt', title: '创建时间', width: 175 },
      { field: 'action', title: '操作', width: 200, fixed: 'right', slots: { default: 'action' } },
    ];

    onMounted(async () => {
      load();
      try {
        roles.value = await getRoleListApi();
      } catch {
        // 传输层错误已由 errorMessageResponseInterceptor 提示
      }
    });

    // Page 自带 gap:10px，用 important 覆盖为 12px；高度 / flex 列布局由 Page 自身提供
    return () => (
      <Page
        class="gap-3!"
        v-slots={{
          header: () => (
            <Card padding="16px">
              <SearchForm title="用户管理" modelValue={searchForm} schema={searchProps} onSearch={onSearch} />
            </Card>
          ),
        }}
      >
        <Card class="flex-1 min-h-0" padding="16px">
          <VxeGridWrap columns={columns} data={list.value} loading={loading.value} autoHeight>
            {{
              'grid-header': () => (
                <div class="flex w-full items-center gap-2">
                  <div class="text-[12px] text-foreground-secondary">共 {pagination.total} 个用户</div>
                  <div class="flex-1" />
                  <Button type="primary" onClick={openCreate}>
                    <Plus />
                    新建用户
                  </Button>
                </div>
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
                    roles: ({ row }: any) => <span class="text-left">{roleName(row.roleIds) || '—'}</span>,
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
                    action: ({ row }: any) => (
                      <ElSpace>
                        <Button size="small" link type="primary" onClick={() => openEdit(row)}>
                          编辑
                        </Button>
                        <Button size="small" link type="warning" onClick={() => openReset(row)}>
                          重置密码
                        </Button>
                        <Button size="small" link type="danger" onClick={() => handleDelete(row)}>
                          删除
                        </Button>
                      </ElSpace>
                    ),
                  }}
                </TableGrid>
              ),
            }}
          </VxeGridWrap>
        </Card>

        <UserFormDialog v-model={userFormVisible.value} user={userFormUser.value} roles={roles.value} onSaved={load} />
        <ResetPasswordDialog v-model={resetVisible.value} user={resetUser.value} onSaved={load} />
      </Page>
    );
  },
});
