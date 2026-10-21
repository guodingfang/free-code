import { defineComponent, reactive, ref, watch, computed } from 'vue';
import { ElButton, ElInput, ElInputNumber, ElMessage, ElOption, ElSelect } from 'element-plus';
import { css } from '@emotion/css';
import type { ModuleItem, ModuleVariable, ModuleVariableType } from '@free-code/types';
import { createVariableApi, updateVariableApi } from '@/api';
import { Dialog, FormList } from '@free-code/ui';
import type { FormSchema } from '@free-code/ui';

const VALUE_TYPE_OPTIONS: { label: string; value: ModuleVariableType }[] = [
  { label: '字符串 string', value: 'string' },
  { label: '数字 number', value: 'number' },
  { label: '布尔 boolean', value: 'boolean' },
  { label: '对象 object', value: 'object' },
];

const coerceValue = (raw: string, type: ModuleVariableType): any => {
  if (raw.trim() === '') return type === 'string' ? '' : undefined;
  switch (type) {
    case 'number':
      return Number(raw);
    case 'boolean':
      return raw === 'true' || raw === '1';
    case 'object':
      try {
        return JSON.parse(raw);
      } catch {
        return raw;
      }
    default:
      return raw;
  }
};

const initValueText = (variable: ModuleVariable): string => {
  const raw = variable.value;
  if (raw == null || raw === '')
    return variable.valueType === 'boolean' ? 'false' : variable.valueType === 'object' ? '{}' : '';
  if (typeof raw === 'object') return JSON.stringify(raw, null, 2);
  return String(raw);
};

export default defineComponent({
  name: 'VariableFormDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    variable: { type: Object as () => ModuleVariable | null, default: null },
    modules: { type: Array as () => ModuleItem[], default: () => [] },
  },
  emits: ['update:modelValue', 'saved'],
  setup(props, { emit }) {
    const form = reactive({
      code: '',
      name: '',
      moduleId: '',
      valueType: 'string' as ModuleVariableType,
      valueText: '',
      description: '',
      status: 'enabled' as 'enabled' | 'disabled',
      [Symbol.toStringTag]: '',
    });
    const submitting = ref(false);

    const isEdit = () => !!props.variable;

    watch(
      () => props.modelValue,
      (visible) => {
        if (!visible) return;
        if (props.variable) {
          const variable = props.variable;
          form.code = variable.code;
          form.name = variable.name;
          form.moduleId = variable.moduleId;
          form.valueType = variable.valueType || 'string';
          form.valueText = initValueText(variable);
          form.description = variable.description || '';
          form.status = variable.status || 'enabled';
        } else {
          form.code = '';
          form.name = '';
          form.moduleId = '';
          form.valueType = 'string';
          form.valueText = '';
          form.description = '';
          form.status = 'enabled';
        }
      },
    );

    const onTypeChange = (valueType: any) => {
      form.valueType = valueType as ModuleVariableType;
      form.valueText = valueType === 'boolean' ? 'false' : valueType === 'object' ? '{}' : '';
    };

    const schema = computed<FormSchema>(() => [
      {
        value: 'code',
        label: '变量编码',
        type: 'input',
        required: true,
        props: { placeholder: '唯一编码，如 site_name', maxlength: 50, disabled: isEdit() },
      },
      {
        value: 'name',
        label: '变量名称',
        type: 'input',
        required: true,
        props: { placeholder: '如 站点名称', maxlength: 50 },
      },
      {
        value: 'moduleId',
        label: '归属模块',
        type: 'select',
        required: true,
        props: { filterable: true, placeholder: '选择模块' },
        options: props.modules.map((module) => ({ label: `${module.name}（${module.code}）`, value: module.id })),
      },
      {
        value: 'valueType',
        label: '值类型',
        type: 'select',
        options: VALUE_TYPE_OPTIONS,
        change: onTypeChange,
      },
      // valueText 通过 slot 自定义渲染
      {
        value: 'status',
        label: '状态',
        type: 'select',
        options: [
          { label: '启用', value: 'enabled' },
          { label: '停用', value: 'disabled' },
        ],
      },
      {
        value: 'description',
        label: '描述',
        type: 'textarea',
        props: { rows: 2, placeholder: '用途说明（可选）', maxlength: 200 },
      },
    ]);

    const handleClose = () => emit('update:modelValue', false);

    const handleSubmit = async () => {
      if (!form.code.trim() || !form.name.trim()) {
        ElMessage.warning('请填写变量编码和名称');
        return;
      }
      if (!form.moduleId) {
        ElMessage.warning('请选择归属模块');
        return;
      }
      const payload = {
        code: form.code.trim(),
        name: form.name.trim(),
        moduleId: form.moduleId,
        valueType: form.valueType,
        value: coerceValue(String(form.valueText ?? ''), form.valueType),
        description: form.description.trim() || undefined,
        status: form.status,
      };
      submitting.value = true;
      try {
        if (isEdit()) {
          await updateVariableApi(props.variable!.id, payload);
          ElMessage.success('已保存');
        } else {
          await createVariableApi(payload);
          ElMessage.success('变量创建成功');
        }
        emit('saved');
        handleClose();
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      } finally {
        submitting.value = false;
      }
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        title={isEdit() ? '编辑模块变量' : '新建模块变量'}
        width="560px"
        autoHeight
        contentHeight="60vh"
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
      >
        {{
          default: () => (
            <FormList schema={schema.value} modelValue={form} labelWidth="90px">
              {{
                valueText: () =>
                  form.valueType === 'number' ? (
                    <ElInputNumber
                      modelValue={form.valueText === '' ? undefined : Number(form.valueText)}
                      onUpdate:modelValue={(value: number | undefined) => (form.valueText = String(value ?? ''))}
                      style={{ width: '100%' }}
                    />
                  ) : form.valueType === 'boolean' ? (
                    <ElSelect v-model={form.valueText} style={{ width: '100%' }}>
                      <ElOption label="true" value="true" />
                      <ElOption label="false" value="false" />
                    </ElSelect>
                  ) : form.valueType === 'object' ? (
                    <ElInput
                      v-model={form.valueText}
                      type="textarea"
                      rows={4}
                      placeholder={'JSON 对象，如 {"theme":"green"}'}
                      class={css({ fontFamily: 'monospace', fontSize: '12px' })}
                    />
                  ) : (
                    <ElInput v-model={form.valueText} placeholder="默认值（字符串）" />
                  ),
              }}
            </FormList>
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
