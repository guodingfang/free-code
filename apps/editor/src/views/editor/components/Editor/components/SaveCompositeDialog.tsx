import { defineComponent, reactive, ref, watch } from 'vue';
import type { PropType } from 'vue';
import { ElForm, ElFormItem, ElInput, ElMessage } from 'element-plus';
import { Button, Dialog } from '@free-code/ui';
import { createComponentApi } from '@/api';
import { usePublishedComponents } from '@/composables/usePublishedComponents';
import { serializeSelection } from '@/utils/composite';

/**
 * 存为组合组件：画布选中子树 → 序列化为资产 content → POST /components（type=composite）。
 * 编码是 element.type，创建后不可修改；归属模块与操作人已由后端移除。
 */
export default defineComponent({
  name: 'SaveCompositeDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    selected: { type: Object as PropType<{ type: string; id: string } | null>, default: null },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const { invalidate: invalidatePublishedComponents } = usePublishedComponents('composite');
    const saving = ref(false);
    const form = reactive({ code: '', name: '', description: '' });

    watch(
      () => props.modelValue,
      (visible) => {
        if (!visible) return;
        form.code = '';
        form.name = '';
        form.description = '';
      },
    );

    const handleClose = () => emit('update:modelValue', false);

    const handleSave = async () => {
      if (!props.selected) return;
      if (!form.code.trim() || !form.name.trim()) {
        ElMessage.warning('请填写编码与名称');
        return;
      }
      const content = serializeSelection(props.selected.id);
      if (!content) {
        ElMessage.error('选中元素数据缺失，无法保存');
        return;
      }
      saving.value = true;
      try {
        const component = await createComponentApi({
          code: form.code.trim(),
          name: form.name.trim(),
          type: 'composite',
          description: form.description.trim() || undefined,
          content,
        });
        if (component) {
          // 已发布列表在另一个面板里缓存着，标记过期：下次打开组合页签重新取
          invalidatePublishedComponents();
          ElMessage.success(`已保存为组合组件「${component.name}」`);
          handleClose();
        } else {
          // 兜底文案：后端原文要靠 preset-interceptors 的失败判定修好后由 errorMessageResponseInterceptor 弹出
          ElMessage.error('保存失败');
        }
      } catch {
        // 传输层错误已由 errorMessageResponseInterceptor 提示
      } finally {
        saving.value = false;
      }
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
        title="存为组合组件"
        width="520px"
        align-center
        v-slots={{
          footer: () => (
            <div class="flex justify-end gap-2">
              <Button onClick={handleClose}>取消</Button>
              <Button type="primary" loading={saving.value} onClick={handleSave}>
                保存
              </Button>
            </div>
          ),
        }}
      >
        <ElForm label-position="top" model={form}>
          <ElFormItem label="编码">
            <ElInput v-model={form.code} placeholder="唯一编码，即组件在页面里的 element.type" />
          </ElFormItem>
          <ElFormItem label="名称">
            <ElInput v-model={form.name} placeholder="组合组件名称" />
          </ElFormItem>
          <ElFormItem label="描述">
            <ElInput v-model={form.description} type="textarea" rows={2} placeholder="用途说明（可选）" />
          </ElFormItem>
        </ElForm>
      </Dialog>
    );
  },
});
