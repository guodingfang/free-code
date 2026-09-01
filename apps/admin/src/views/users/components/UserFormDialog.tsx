import { defineComponent, reactive, ref, watch } from 'vue';
import { ElButton, ElForm, ElFormItem, ElInput, ElMessage, ElOption, ElSelect, ElSwitch } from 'element-plus';
import type { RoleItem, UserItem } from '@free-code/types';
import { createUser, updateUser } from '@/api/user';
import { Dialog } from '@free-code/ui';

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

    // 每次打开按 user 初始化表单（编辑填充 / 新建清空）
    watch(
      () => props.modelValue,
      (v) => {
        if (!v) return;
        const u = props.user;
        form.id = u?.id;
        form.username = u?.username || '';
        form.nickname = u?.nickname || '';
        form.password = '';
        form.roleIds = u ? [...u.roleIds] : [];
        form.status = u ? u.status : 1;
      },
    );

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
          const res = await updateUser(form.id, {
            nickname: form.nickname.trim(),
            roleIds: form.roleIds,
            status: form.status,
          });
          if (res.code !== 0) {
            ElMessage.error(res.message);
            return;
          }
          ElMessage.success('已保存');
        } else {
          const res = await createUser({
            username: form.username.trim(),
            nickname: form.nickname.trim(),
            password: form.password,
            roleIds: form.roleIds,
            status: form.status,
          });
          if (res.code !== 0) {
            ElMessage.error(res.message);
            return;
          }
          ElMessage.success('用户创建成功');
        }
        emit('saved');
        handleClose();
      } finally {
        submitting.value = false;
      }
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        title={form.id ? '编辑用户' : '新建用户'}
        width="480px"
        onUpdate:modelValue={(v: boolean) => emit('update:modelValue', v)}
      >
        {{
          default: () => (
            <ElForm labelWidth="90px">
              <ElFormItem label="用户名" required>
                <ElInput v-model={form.username} placeholder="登录账号" maxlength={30} disabled={!!form.id} />
              </ElFormItem>
              <ElFormItem label="昵称" required>
                <ElInput v-model={form.nickname} placeholder="显示名称" maxlength={30} />
              </ElFormItem>
              {!form.id && (
                <ElFormItem label="初始密码" required>
                  <ElInput v-model={form.password} type="password" placeholder="登录密码" show-password />
                </ElFormItem>
              )}
              <ElFormItem label="角色">
                <ElSelect v-model={form.roleIds} multiple placeholder="选择角色" style={{ width: '100%' }}>
                  {props.roles.map((r) => (
                    <ElOption key={r.id} label={r.name} value={r.id} />
                  ))}
                </ElSelect>
              </ElFormItem>
              <ElFormItem label="状态">
                <ElSwitch
                  v-model={form.status}
                  active-value={1}
                  inactive-value={0}
                  active-text="启用"
                  inactive-text="禁用"
                />
              </ElFormItem>
            </ElForm>
          ),
          footer: () => (
            <div>
              <ElButton onClick={handleClose}>取消</ElButton>
              <ElButton type="primary" loading={submitting.value} onClick={handleSubmit}>
                保存
              </ElButton>
            </div>
          ),
        }}
      </Dialog>
    );
  },
});
