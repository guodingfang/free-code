import { defineComponent, reactive, ref, watch } from 'vue';
import type { PropType } from 'vue';
import { ElForm, ElFormItem, ElInput, ElMessage, ElOption, ElSelect } from 'element-plus';
import { Button, Dialog } from '@free-code/ui';
import { usePageStore, useUserStore } from '@free-code/store';
import { createComponentApi, getModulesApi } from '@/api';
import { usePublishedComponents } from '@/composables/usePublishedComponents';
import { serializeSelection } from '@/utils/composite';
import type { ModuleItem } from '@free-code/types';

/**
 * 存为组合组件：画布选中子树 → 序列化为资产 content → POST 到模块组件库。
 * 编码/名称/归属模块必填；归属模块默认取页面关联模块（Part 1 引入 pageStore.moduleId）。
 */
export default defineComponent({
  name: 'SaveCompositeDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    selected: { type: Object as PropType<{ type: string; id: string } | null>, default: null },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const pageStore = usePageStore();
    const userStore = useUserStore();
    const { invalidate: invalidatePublishedComponents } = usePublishedComponents();
    const modules = ref<ModuleItem[]>([]);
    const saving = ref(false);
    const form = reactive({ code: '', name: '', moduleId: '', description: '' });

    // 打开时初始化：重置表单；归属模块默认页面关联模块（缺失时取第一个可用模块）
    watch(
      () => props.modelValue,
      async (visible) => {
        if (!visible) return;
        form.code = '';
        form.name = '';
        form.description = '';
        form.moduleId = pageStore.moduleId || '';
        if (!modules.value.length) {
          try {
            const moduleList = await getModulesApi();
            modules.value = moduleList.list;
          } catch {
            // 传输层错误已由 errorMessageResponseInterceptor 提示，这里退回「无可选模块」
          }
        }
        if (!form.moduleId) form.moduleId = modules.value[0]?.id || '';
      },
    );

    const handleClose = () => emit('update:modelValue', false);

    const handleSave = async () => {
      if (!props.selected) return;
      if (!form.code.trim() || !form.name.trim() || !form.moduleId) {
        ElMessage.warning('请填写编码、名称并选择归属模块');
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
          moduleId: form.moduleId,
          description: form.description.trim() || undefined,
          content,
          operator: userStore.userInfo?.username || 'admin',
        });
        if (component) {
          // 已发布列表在另一个面板里缓存着，标记过期：下次打开组合/业务页签重新取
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
            <ElInput v-model={form.code} placeholder="唯一编码，如 device_status_card" />
          </ElFormItem>
          <ElFormItem label="名称">
            <ElInput v-model={form.name} placeholder="组合组件名称" />
          </ElFormItem>
          <ElFormItem label="归属模块">
            <ElSelect v-model={form.moduleId} placeholder="选择模块" style={{ width: '100%' }}>
              {modules.value.map((module) => (
                <ElOption key={module.id} value={module.id} label={`${module.name}（${module.code}）`} />
              ))}
            </ElSelect>
          </ElFormItem>
          <ElFormItem label="描述">
            <ElInput v-model={form.description} type="textarea" rows={2} placeholder="用途说明（可选）" />
          </ElFormItem>
        </ElForm>
      </Dialog>
    );
  },
});
