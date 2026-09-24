import { defineComponent, reactive, ref, watch } from 'vue';
import { ElButton, ElForm, ElFormItem, ElInput, ElMessage, ElOption, ElSelect } from 'element-plus';
import type { ModuleStatus } from '@free-code/types';
import { createModule } from '@/api/module';
import { Dialog } from '@free-code/ui';

interface ModuleForm {
  code: string;
  name: string;
  status: ModuleStatus;
  description: string;
  leader: string;
  icon: string;
}

/** 新建模块弹窗：只建基本信息（编辑走详情页 Tab），保存后 emit saved */
export default defineComponent({
  name: 'ModuleFormDialog',
  props: {
    modelValue: { type: Boolean, default: false },
  },
  emits: ['update:modelValue', 'saved'],
  setup(props, { emit }) {
    const form = reactive<ModuleForm>({
      code: '',
      name: '',
      status: 'enabled',
      description: '',
      leader: '',
      icon: '',
    });
    const submitting = ref(false);

    // 每次打开清空表单
    watch(
      () => props.modelValue,
      (visible) => {
        if (!visible) return;
        form.code = '';
        form.name = '';
        form.status = 'enabled';
        form.description = '';
        form.leader = '';
        form.icon = '';
      },
    );

    const handleClose = () => emit('update:modelValue', false);

    const handleSubmit = async () => {
      if (!form.code.trim() || !form.name.trim()) {
        ElMessage.warning('请填写模块编码和名称');
        return;
      }
      submitting.value = true;
      try {
        const response = await createModule({
          code: form.code.trim(),
          name: form.name.trim(),
          description: form.description.trim(),
          status: form.status,
          leader: form.leader.trim() || undefined,
          icon: form.icon.trim() || undefined,
        });
        if (response.code !== 0) {
          ElMessage.error(response.message);
          return;
        }
        ElMessage.success('模块创建成功');
        emit('saved');
        handleClose();
      } finally {
        submitting.value = false;
      }
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        title="新建模块"
        width="520px"
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
      >
        {{
          default: () => (
            <ElForm labelWidth="90px">
              <ElFormItem label="模块编码" required>
                <ElInput v-model={form.code} placeholder="唯一编码，如 shanxi" maxlength={50} />
              </ElFormItem>
              <ElFormItem label="模块名称" required>
                <ElInput v-model={form.name} placeholder="如 山西新能源" maxlength={50} />
              </ElFormItem>
              <ElFormItem label="状态">
                <ElSelect v-model={form.status} style={{ width: '100%' }}>
                  <ElOption label="启用" value="enabled" />
                  <ElOption label="停用" value="disabled" />
                </ElSelect>
              </ElFormItem>
              <ElFormItem label="负责人">
                <ElInput v-model={form.leader} placeholder="负责人姓名" maxlength={50} />
              </ElFormItem>
              <ElFormItem label="图标">
                <ElInput v-model={form.icon} placeholder="图标名（可选，如 ep/box）" maxlength={50} />
              </ElFormItem>
              <ElFormItem label="描述">
                <ElInput v-model={form.description} type="textarea" rows={2} placeholder="模块描述" maxlength={200} />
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
