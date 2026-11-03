import { computed, defineComponent, reactive, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import { useUserStore } from '@free-code/store';
import { saveAsTemplateApi } from '@/api';
import { Button, Dialog, FormList } from '@free-code/ui';
import type { FormSchema } from '@free-code/ui';

/** 存为模板弹窗：后端 PageTemplateDTO 的 id 与 name 都必填，description 选填 */
export default defineComponent({
  name: 'SaveAsTemplateDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    pageId: { type: String, required: true },
    pageName: { type: String, default: '' },
    pageDescription: { type: String, default: '' },
  },
  emits: ['update:modelValue', 'saved'],
  setup(props, { emit }) {
    const userStore = useUserStore();
    const form = reactive({ name: '', description: '' });
    const submitting = ref(false);

    const schema = computed<FormSchema>(() => [
      {
        value: 'name',
        label: '模板名称',
        type: 'input',
        required: true,
        props: { placeholder: '请输入模板名称', maxlength: 50, showWordLimit: true },
      },
      {
        value: 'description',
        label: '模板描述',
        type: 'textarea',
        props: { rows: 3, placeholder: '选填', maxlength: 200, resize: 'none' },
      },
    ]);

    watch(
      () => props.modelValue,
      (visible) => {
        if (!visible) return;
        form.name = props.pageName;
        form.description = props.pageDescription;
      },
    );

    const handleClose = () => emit('update:modelValue', false);

    const handleSubmit = async () => {
      const name = form.name.trim();
      if (!name) {
        ElMessage.warning('请输入模板名称');
        return;
      }
      submitting.value = true;
      try {
        const template = await saveAsTemplateApi({
          pageId: props.pageId,
          name,
          description: form.description.trim() || undefined,
          author: userStore.name,
        });
        ElMessage.success(`已另存为模板「${template.name || name}」`);
        emit('update:modelValue', false);
        emit('saved', template);
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      } finally {
        submitting.value = false;
      }
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        title="存为模板"
        width="520px"
        autoHeight
        contentHeight="60vh"
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
      >
        {{
          default: () => <FormList schema={schema.value} modelValue={form} labelWidth="80px" />,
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
