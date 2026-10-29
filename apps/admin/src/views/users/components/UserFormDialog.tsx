import { defineComponent, reactive, ref, watch, computed } from 'vue';
import { ElMessage } from 'element-plus';
import type { RoleItem, UserItem } from '@free-code/types';
import { createUserApi, updateUserApi } from '@/api';
import { Button, Dialog, FormList } from '@free-code/ui';
import type { FormSchema } from '@free-code/ui';

interface UserForm {
  id?: string;
  username: string;
  nickname: string;
  password: string;
  roleIds: string[];
  status: 1 | 0;
}

/** 新建/编辑用户弹窗：user 为 null 时新建（含初始密码），否则编辑（用户名只读），保存后 emit saved */
export default defineComponent({
  name: 'UserFormDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    roles: { type: Array as () => RoleItem[], default: () => [] },
    user: { type: Object as () => UserItem | null, default: null },
  },
  emits: ['update:modelValue', 'saved'],
  setup(props, { emit }) {
    const form = reactive<UserForm>({
      id: undefined,
      username: '',
      nickname: '',
      password: '',
      roleIds: [],
      status: 1,
    });
    const submitting = ref(false);

    watch(
      () => props.modelValue,
      (visible) => {
        if (!visible) return;
        const user = props.user;
        form.id = user?.id;
        form.username = user?.username || '';
        form.nickname = user?.nickname || '';
        form.password = '';
        form.roleIds = user ? [...user.roleIds] : [];
        form.status = user ? user.status : 1;
      },
    );

    const schema = computed<FormSchema>(() => [
      {
        value: 'username',
        label: '用户名',
        type: 'input',
        required: true,
        props: { disabled: !!form.id, maxlength: 30, placeholder: '登录账号' },
      },
      {
        value: 'nickname',
        label: '昵称',
        type: 'input',
        required: true,
        props: { maxlength: 30, placeholder: '显示名称' },
      },
      ...(!form.id
        ? [
            {
              value: 'password',
              label: '初始密码',
              type: 'input',
              required: true,
              props: { type: 'password', placeholder: '登录密码', showPassword: true },
            },
          ]
        : []),
      {
        value: 'roleIds',
        label: '角色',
        type: 'select',
        props: { multiple: true, collapseTags: true, collapseTagsTooltip: true, placeholder: '选择角色' },
        options: props.roles.map((role) => ({ label: role.name, value: role.id })),
      },
      {
        value: 'status',
        label: '状态',
        type: 'switch',
        options: [
          { label: '启用', value: 1 },
          { label: '禁用', value: 0 },
        ],
      },
    ]);

    const handleClose = () => emit('update:modelValue', false);

    const handleSubmit = async () => {
      if (!form.username.trim() || !form.nickname.trim()) {
        ElMessage.warning('请填写用户名和昵称');
        return;
      }
      if (!form.id && !form.password) {
        ElMessage.warning('请设置初始密码');
        return;
      }
      submitting.value = true;
      try {
        if (form.id) {
          await updateUserApi(form.id, {
            nickname: form.nickname.trim(),
            roleIds: form.roleIds,
            status: form.status,
          });
          ElMessage.success('已保存');
        } else {
          await createUserApi({
            username: form.username.trim(),
            nickname: form.nickname.trim(),
            password: form.password,
            roleIds: form.roleIds,
            status: form.status,
          });
          ElMessage.success('用户创建成功');
        }
        emit('saved');
        handleClose();
      } catch {
        // 传输层错误已由 errorMessageResponseInterceptor 提示
      } finally {
        submitting.value = false;
      }
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        title={form.id ? '编辑用户' : '新建用户'}
        width="520px"
        autoHeight
        contentHeight="60vh"
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
      >
        {{
          default: () => <FormList schema={schema.value} modelValue={form} labelWidth="90px" />,
          footer: () => (
            <div class="flex justify-end gap-2">
              <Button onClick={handleClose}>取消</Button>
              <Button type="primary" loading={submitting.value} onClick={handleSubmit}>
                保存
              </Button>
            </div>
          ),
        }}
      </Dialog>
    );
  },
});
