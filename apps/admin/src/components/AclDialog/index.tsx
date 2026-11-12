import { computed, defineComponent, reactive, ref, watch } from 'vue';
import type { PropType } from 'vue';
import { ElMessage, ElOption, ElSelect, ElTag } from 'element-plus';
import Lock from '~icons/lucide/lock';
import UserRound from '~icons/lucide/user-round';
import Users from '~icons/lucide/users';
import type { RoleItem, UserItem } from '@free-code/types';
import { Button, Dialog } from '@free-code/ui';
import { getRoleListApi, getUserListApi } from '@/api';
import EmptyState from '@/components/EmptyState';
import { confirmDanger } from '@/utils/confirm';

export type AclSubjectType = 'user' | 'role';

export interface AclEntry {
  id: string;
  subjectType: AclSubjectType;
  subjectId: string;
  permission: string;
  createdBy?: string;
  createdAt?: string;
}

export interface AclPermissionOption {
  value: string;
  label: string;
  tag: 'info' | 'primary' | 'success' | 'warning' | 'danger';
}

/**
 * 通用授权弹窗（页面 ACL / 文档 ACL）：上方一条授予表单，下方是已授权列表。
 * 取数 / 写入全部由调用方注入，组件只负责主体选择与列表交互。
 */
export default defineComponent({
  name: 'AdminAclDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    title: { type: String, default: '权限' },
    resourceId: { type: String, default: '' },
    permissions: { type: Array as PropType<AclPermissionOption[]>, required: true },
    list: {
      type: Function as PropType<(resourceId: string) => Promise<AclEntry[]>>,
      required: true,
    },
    grant: {
      type: Function as PropType<
        (payload: { subjectType: AclSubjectType; subjectId: string; permission: string }) => Promise<void>
      >,
      required: true,
    },
    revoke: { type: Function as PropType<(id: string) => Promise<void>>, required: true },
  },
  emits: ['update:modelValue', 'changed'],
  setup(props, { emit }) {
    const entries = ref<AclEntry[]>([]);
    const users = ref<UserItem[]>([]);
    const roles = ref<RoleItem[]>([]);
    const loading = ref(false);
    const granting = ref(false);
    const revokingId = ref('');

    const form = reactive<{ subjectType: AclSubjectType; subjectId: string; permission: string }>({
      subjectType: 'user',
      subjectId: '',
      permission: props.permissions[0]?.value ?? 'view',
    });

    const subjectOptions = computed(() =>
      form.subjectType === 'user'
        ? users.value.map((user) => ({ value: String(user.id), label: user.nickname || user.username }))
        : roles.value.map((role) => ({ value: String(role.id), label: role.name })),
    );

    const subjectLabel = (entry: AclEntry): string => {
      if (entry.subjectType === 'role') {
        const role = roles.value.find((item) => String(item.id) === entry.subjectId);
        return role ? `角色 · ${role.name}` : `角色 · ${entry.subjectId}`;
      }
      const user = users.value.find((item) => String(item.id) === entry.subjectId);
      return user ? `用户 · ${user.nickname || user.username}` : `用户 · ${entry.subjectId}`;
    };

    const permissionOption = (value: string) => props.permissions.find((option) => option.value === value);

    const loadSubjects = async () => {
      if (users.value.length && roles.value.length) return;
      const [userResult, roleResult] = await Promise.allSettled([
        getUserListApi({ page: 1, pageSize: 100 }),
        getRoleListApi(),
      ]);
      if (userResult.status === 'fulfilled') users.value = userResult.value.list;
      if (roleResult.status === 'fulfilled') roles.value = roleResult.value;
    };

    const loadEntries = async () => {
      if (!props.resourceId) return;
      loading.value = true;
      try {
        entries.value = await props.list(props.resourceId);
      } catch {
        entries.value = [];
      } finally {
        loading.value = false;
      }
    };

    const load = async () => {
      await Promise.all([loadSubjects(), loadEntries()]);
    };

    watch(
      () => [props.modelValue, props.resourceId] as const,
      ([visible]) => {
        if (!visible) return;
        form.subjectId = '';
        form.permission = props.permissions[0]?.value ?? 'view';
        entries.value = [];
        void load();
      },
    );

    // 切换主体类型后旧的 subjectId 不属于新列表，必须清掉，否则会授给同 id 的另一个主体
    watch(
      () => form.subjectType,
      () => {
        form.subjectId = '';
      },
    );

    const handleGrant = async () => {
      if (!props.resourceId || !form.subjectId) {
        ElMessage.warning('请选择授权对象');
        return;
      }
      granting.value = true;
      try {
        await props.grant({
          subjectType: form.subjectType,
          subjectId: form.subjectId,
          permission: form.permission,
        });
        ElMessage.success('已授予');
        form.subjectId = '';
        await loadEntries();
        emit('changed');
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      } finally {
        granting.value = false;
      }
    };

    const handleRevoke = async (entry: AclEntry) => {
      const confirmed = await confirmDanger(`确定撤销「${subjectLabel(entry)}」的这条授权吗？`);
      if (!confirmed) return;
      revokingId.value = entry.id;
      try {
        await props.revoke(entry.id);
        ElMessage.success('已撤销');
        await loadEntries();
        emit('changed');
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      } finally {
        revokingId.value = '';
      }
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        title={props.title}
        width="640px"
        autoHeight
        contentHeight="60vh"
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
      >
        {{
          default: () => (
            <div class="flex min-h-60 flex-col gap-4">
              <div class="flex flex-wrap items-center gap-2 rounded-lg border border-border-light bg-background-subtle/60 p-2.5">
                <ElSelect v-model={form.subjectType} class="w-24!">
                  <ElOption label="用户" value="user" />
                  <ElOption label="角色" value="role" />
                </ElSelect>
                <ElSelect
                  v-model={form.subjectId}
                  class="min-w-40! flex-1!"
                  filterable
                  placeholder={form.subjectType === 'user' ? '选择用户' : '选择角色'}
                >
                  {subjectOptions.value.map((option) => (
                    <ElOption key={option.value} label={option.label} value={option.value} />
                  ))}
                </ElSelect>
                <ElSelect v-model={form.permission} class="w-28!">
                  {props.permissions.map((option) => (
                    <ElOption key={option.value} label={option.label} value={option.value} />
                  ))}
                </ElSelect>
                <Button type="primary" loading={granting.value} onClick={handleGrant}>
                  授予
                </Button>
              </div>

              <div class="flex min-h-0 flex-col gap-2" v-loading={loading.value}>
                <div class="flex items-center justify-between text-[12px] text-foreground-secondary">
                  <span class="inline-flex items-center gap-1">
                    <Lock class="size-3.5" />
                    已授权 {entries.value.length} 条
                  </span>
                  <span>未列入的主体按角色 / 密级默认规则判定</span>
                </div>

                {entries.value.length ? (
                  <div class="flex flex-col divide-y divide-border-light rounded-lg border border-border-light">
                    {entries.value.map((entry) => {
                      const option = permissionOption(entry.permission);
                      const SubjectIcon = entry.subjectType === 'role' ? Users : UserRound;
                      return (
                        <div key={entry.id} class="flex items-center gap-2 px-3 py-2.5">
                          <SubjectIcon class="size-4 shrink-0 text-foreground-secondary" />
                          <span class="min-w-0 flex-1 truncate text-[13px] text-foreground">{subjectLabel(entry)}</span>
                          <ElTag size="small" type={option?.tag ?? 'info'}>
                            {option?.label ?? entry.permission}
                          </ElTag>
                          <Button
                            link
                            type="danger"
                            size="small"
                            loading={revokingId.value === entry.id}
                            onClick={() => handleRevoke(entry)}
                          >
                            撤销
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div class="flex flex-1 items-center justify-center py-10">
                    <EmptyState description="还没有单独授权" hint="没有授权时按 owner / admin / 角色默认规则判定" />
                  </div>
                )}
              </div>
            </div>
          ),
          footer: () => (
            <div class="flex justify-end">
              <Button onClick={() => emit('update:modelValue', false)}>关闭</Button>
            </div>
          ),
        }}
      </Dialog>
    );
  },
});
