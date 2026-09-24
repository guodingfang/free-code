import { defineComponent, reactive, ref, watch } from 'vue';
import { ElButton, ElForm, ElFormItem, ElInput, ElMessage, ElOption, ElSelect } from 'element-plus';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import type { ComponentAsset, ComponentVisibility, ModuleItem } from '@free-code/types';
import { updateComponent } from '@/api/component';
import { Dialog } from '@free-code/ui';

const VISIBILITY_OPTIONS: { label: string; value: ComponentVisibility }[] = [
  { label: '平台内置', value: 'platform' },
  { label: '团队共享', value: 'shared' },
  { label: '模块私有', value: 'module' },
];

/** 组合组件元数据编辑弹窗（content 由编辑器「存为组合组件」构建，管理端只改元数据） */
export default defineComponent({
  name: 'ComponentFormDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    component: { type: Object as () => ComponentAsset | null, default: null },
    modules: { type: Array as () => ModuleItem[], default: () => [] },
  },
  emits: ['update:modelValue', 'saved'],
  setup(props, { emit }) {
    const form = reactive({
      code: '',
      name: '',
      moduleId: '',
      visibility: 'module' as ComponentVisibility,
      description: '',
    });
    const submitting = ref(false);

    // 每次打开按 component 初始化表单
    watch(
      () => props.modelValue,
      (value) => {
        if (!value) return;
        const component = props.component;
        form.code = component?.code || '';
        form.name = component?.name || '';
        form.moduleId = component?.moduleId || '';
        form.visibility = component?.visibility || 'module';
        form.description = component?.description || '';
      },
    );

    const handleClose = () => emit('update:modelValue', false);

    const handleSubmit = async () => {
      if (!props.component) return;
      if (!form.code.trim() || !form.name.trim()) {
        ElMessage.warning('请填写编码和名称');
        return;
      }
      if (!form.moduleId) {
        ElMessage.warning('请选择归属模块');
        return;
      }
      submitting.value = true;
      try {
        const response = await updateComponent(props.component.id, {
          code: form.code.trim(),
          name: form.name.trim(),
          moduleId: form.moduleId,
          visibility: form.visibility,
          description: form.description.trim(),
        });
        if (response.code !== 0) {
          ElMessage.error(response.message);
          return;
        }
        ElMessage.success('已保存');
        emit('saved');
        handleClose();
      } finally {
        submitting.value = false;
      }
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
        title={props.component ? `编辑组合组件「${props.component.name}」` : '组合组件'}
        width="520px"
        align-center
        v-slots={{
          footer: () => (
            <div class={css(cs.flex, cs.jc_fe, cs.gap_x2)}>
              <ElButton onClick={handleClose}>取消</ElButton>
              <ElButton type="primary" loading={submitting.value} onClick={handleSubmit}>
                保存
              </ElButton>
            </div>
          ),
        }}
      >
        <ElForm label-position="top" model={form}>
          <ElFormItem label="编码">
            <ElInput v-model={form.code} placeholder="唯一编码" />
          </ElFormItem>
          <ElFormItem label="名称">
            <ElInput v-model={form.name} placeholder="组合组件名称" />
          </ElFormItem>
          <ElFormItem label="归属模块">
            <ElSelect v-model={form.moduleId} placeholder="选择模块" style={{ width: '100%' }}>
              {props.modules.map((module) => (
                <ElOption key={module.id} value={module.id} label={`${module.name}（${module.code}）`} />
              ))}
            </ElSelect>
          </ElFormItem>
          <ElFormItem label="可见性">
            <ElSelect v-model={form.visibility} style={{ width: '100%' }}>
              {VISIBILITY_OPTIONS.map((option) => (
                <ElOption key={option.value} value={option.value} label={option.label} />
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
