import { defineComponent, reactive, ref, watch } from 'vue';
import { ElForm, ElFormItem, ElInput, ElButton, ElMessage } from 'element-plus';
import { css } from '@emotion/css';
import { createPage } from '@/api/page';
import { useUserStore } from '@free-code/store';
import { Dialog } from '@free-code/ui';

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

    // 每次打开清空表单
    watch(
      () => props.modelValue,
      (v) => {
        if (v) {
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
        const res = await createPage({
          name: form.name.trim(),
          description: form.description.trim() || undefined,
          author: userStore.name,
        });
        if (res.code !== 0) {
          ElMessage.error(res.message);
          return;
        }
        ElMessage.success('页面创建成功');
        emit('update:modelValue', false);
        emit('created', res.data.id);
      } finally {
        submitting.value = false;
      }
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        title="新建页面"
        width="480px"
        onUpdate:modelValue={(v: boolean) => emit('update:modelValue', v)}
      >
        {{
          default: () => (
            <ElForm labelWidth="80px">
              <ElFormItem label="页面名称" required>
                <ElInput v-model={form.name} placeholder="请输入页面名称" maxlength={50} show-word-limit />
              </ElFormItem>
              <ElFormItem label="页面描述">
                <ElInput
                  v-model={form.description}
                  type="textarea"
                  rows={3}
                  placeholder="选填"
                  maxlength={200}
                  class={css({ resize: 'none' })}
                />
              </ElFormItem>
            </ElForm>
          ),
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
