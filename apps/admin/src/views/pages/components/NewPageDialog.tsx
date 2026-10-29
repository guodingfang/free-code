import { computed, defineComponent, reactive, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import { createPageApi, setPageModuleApi } from '@/api';
import { useUserStore } from '@free-code/store';
import { Button, Dialog, FormList } from '@free-code/ui';
import type { FormSchema } from '@free-code/ui';
import type { ModuleItem } from '@free-code/types';

/** 新建页面弹窗：名称 + 归属模块（可选）+ 描述 → createPage → emit created(pageId) */
export default defineComponent({
  name: 'NewPageDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    modules: { type: Array as () => ModuleItem[], default: () => [] },
  },
  emits: ['update:modelValue', 'created'],
  setup(props, { emit }) {
    const userStore = useUserStore();
    const form = reactive({ name: '', moduleId: '', description: '' });
    const submitting = ref(false);

    // 模块列表由父组件异步加载，schema 走 computed 才能在下拉选项到位后刷新
    const schema = computed<FormSchema>(() => [
      {
        value: 'name',
        label: '页面名称',
        type: 'input',
        required: true,
        props: { placeholder: '请输入页面名称', maxlength: 50, showWordLimit: true },
      },
      {
        value: 'moduleId',
        label: '归属模块',
        type: 'select',
        options: props.modules.map((module) => ({ label: module.name, value: module.id })),
        // 非必填：留空 = 不关联模块，使用默认主题
        props: { clearable: true, filterable: true, placeholder: '不关联模块（可选）' },
      },
      {
        value: 'description',
        label: '页面描述',
        type: 'textarea',
        props: { rows: 3, placeholder: '选填', maxlength: 200, resize: 'none' },
      },
    ]);

    watch(
      () => props.modelValue,
      (visible) => {
        if (visible) {
          form.name = '';
          form.moduleId = '';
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
        const createdPage = await createPageApi({
          name: form.name.trim(),
          description: form.description.trim() || undefined,
          author: userStore.name,
        });
        // 归属模块是创建后的独立动作：/pages 的入参没有 moduleId 契约，
        // 走已验证的 /pages/module 设置，失败也只影响关联、不影响已创建的页面
        if (form.moduleId) {
          try {
            await setPageModuleApi(createdPage.id, form.moduleId);
          } catch {
            ElMessage.warning('页面已创建，但归属模块设置失败，可在页面详情中重新关联');
          }
        }
        ElMessage.success('页面创建成功');
        emit('update:modelValue', false);
        emit('created', createdPage.id);
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      } finally {
        submitting.value = false;
      }
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        title="新建页面"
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
                创建
              </Button>
            </div>
          ),
        }}
      </Dialog>
    );
  },
});
