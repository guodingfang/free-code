import { defineComponent, reactive, ref, watch } from 'vue';
import { ElButton, ElMessage } from 'element-plus';
import { css } from '@emotion/css';
import { createPage } from '@/api/page';
import { useUserStore } from '@free-code/store';
import { Dialog, FormList } from '@free-code/ui';
import type { FormSchema } from '@free-code/ui';

const schema: FormSchema = [
  { value: 'name', label: '页面名称', type: 'input', required: true, props: { placeholder: '请输入页面名称', maxlength: 50, showWordLimit: true } },
  { value: 'description', label: '页面描述', type: 'textarea', props: { rows: 3, placeholder: '选填', maxlength: 200, resize: 'none' } },
];

/** 新建页面弹窗：名称 + 描述 → createPage → emit created(pageId) */
export default defineComponent({
  name: 'NewPageDialog',
  props: {
    modelValue: { type: Boolean, default: false },
  },
  emits: ['update:modelValue', 'created'],
  setup(props, { emit }) {
    const userStore = useUserStore();
    const form = reactive({ name: '', description: '' });
    const submitting = ref(false);

    watch(
      () => props.modelValue,
      (visible) => {
        if (visible) {
          form.name = '';
          form.description = '';
        }
      },
    );

    const handleClose = () => emit('update:modelValue', false);

    const handleSubmit = async () => {
      if (!form.name.trim()) {
        ElMessage.warning('请输入页面名称');
        return;
      }
      submitting.value = true;
      try {
        const response = await createPage({
          name: form.name.trim(),
          description: form.description.trim() || undefined,
          author: userStore.name,
        });
        if (response.code !== 0) {
          ElMessage.error(response.message);
          return;
        }
        ElMessage.success('页面创建成功');
        emit('update:modelValue', false);
        emit('created', response.data.id);
      } finally {
        submitting.value = false;
      }
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        title="新建页面"
        width="480px"
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
      >
        {{
          default: () => <FormList schema={schema} modelValue={form} labelWidth="80px" />,
          footer: () => (
            <div>
              <ElButton onClick={handleClose}>取消</ElButton>
              <ElButton type="primary" loading={submitting.value} onClick={handleSubmit}>
                创建
              </ElButton>
            </div>
          ),
        }}
      </Dialog>
    );
  },
});
