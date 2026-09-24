import { defineComponent, reactive, ref, watch } from 'vue';
import { ElButton, ElMessage } from 'element-plus';
import type { RoleItem } from '@free-code/types';
import { createRole, updateRole } from '@/api/role';
import { Dialog, FormList } from '@free-code/ui';
import type { FormSchema } from '@free-code/ui';

interface RoleForm {
  id?: string;
  code: string;
  name: string;
  description: string;
}

const schema: FormSchema = [
  { value: 'code', label: '角色编码', type: 'input', required: true, props: { placeholder: '如 editor / reviewer', maxlength: 30 } },
  { value: 'name', label: '角色名称', type: 'input', required: true, props: { placeholder: '如 页面编辑', maxlength: 30 } },
  { value: 'description', label: '描述', type: 'textarea', props: { rows: 3, placeholder: '选填', maxlength: 100 } },
];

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

    watch(
      () => props.modelValue,
      (visible) => {
        if (!visible) return;
        const role = props.role;
        form.id = role?.id;
        form.code = role?.code || '';
        form.name = role?.name || '';
        form.description = role?.description || '';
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
          const response = await updateRole(form.id, {
            code: form.code.trim(),
            name: form.name.trim(),
            description: form.description.trim() || undefined,
          });
          if (response.code !== 0) {
            ElMessage.error(response.message);
            return;
          }
          ElMessage.success('已保存');
        } else {
          const response = await createRole({
            code: form.code.trim(),
            name: form.name.trim(),
            description: form.description.trim() || undefined,
            menuCodes: [],
          });
          if (response.code !== 0) {
            ElMessage.error(response.message);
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
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
      >
        {{
          default: () => <FormList schema={schema} modelValue={form} labelWidth="90px" />,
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
