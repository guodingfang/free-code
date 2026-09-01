import { defineComponent, reactive, ref, watch } from 'vue';
import { ElButton, ElForm, ElFormItem, ElInput, ElMessage } from 'element-plus';
import type { RoleItem } from '@free-code/types';
import { createRole, updateRole } from '@/api/role';
import { Dialog } from '@free-code/ui';

interface RoleForm {
  id?: string;
  code: string;
  name: string;
  description: string;
}

/** 新建/编辑角色弹窗：role 为 null 时新建（初始 menuCodes 为空），保存后 emit saved */
export default defineComponent({
  name: 'RoleFormDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    role: { type: Object as () => RoleItem | null, default: null },
  },
  emits: ['update:modelValue', 'saved'],
  setup(props, { emit }) {
    const form = reactive<RoleForm>({ id: undefined, code: '', name: '', description: '' });
    const submitting = ref(false);

    // 每次打开按 role 初始化表单（编辑填充 / 新建清空）
    watch(
      () => props.modelValue,
      (v) => {
        if (!v) return;
        const r = props.role;
        form.id = r?.id;
        form.code = r?.code || '';
        form.name = r?.name || '';
        form.description = r?.description || '';
      },
    );

    const handleClose = () => emit('update:modelValue', false);

    const handleSubmit = async () => {
      if (!form.code.trim() || !form.name.trim()) {
        ElMessage.warning('请填写角色编码和名称');
        return;
      }
      submitting.value = true;
      try {
        if (form.id) {
          const res = await updateRole(form.id, {
            code: form.code.trim(),
            name: form.name.trim(),
            description: form.description.trim() || undefined,
          });
          if (res.code !== 0) {
            ElMessage.error(res.message);
            return;
          }
          ElMessage.success('已保存');
        } else {
          const res = await createRole({
            code: form.code.trim(),
            name: form.name.trim(),
            description: form.description.trim() || undefined,
            menuCodes: [],
          });
          if (res.code !== 0) {
            ElMessage.error(res.message);
            return;
          }
          ElMessage.success('角色创建成功');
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
        title={form.id ? '编辑角色' : '新建角色'}
        width="480px"
        onUpdate:modelValue={(v: boolean) => emit('update:modelValue', v)}
      >
        {{
          default: () => (
            <ElForm labelWidth="90px">
              <ElFormItem label="角色编码" required>
                <ElInput v-model={form.code} placeholder="如 editor / reviewer" maxlength={30} />
              </ElFormItem>
              <ElFormItem label="角色名称" required>
                <ElInput v-model={form.name} placeholder="如 页面编辑" maxlength={30} />
              </ElFormItem>
              <ElFormItem label="描述">
                <ElInput v-model={form.description} type="textarea" rows={3} placeholder="选填" maxlength={100} />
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
