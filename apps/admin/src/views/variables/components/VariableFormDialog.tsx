import { defineComponent, reactive, ref, watch } from 'vue';
import { ElButton, ElForm, ElFormItem, ElInput, ElInputNumber, ElMessage, ElOption, ElSelect } from 'element-plus';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import type { ModuleItem, ModuleVariable, ModuleVariableType } from '@free-code/types';
import { createVariable, updateVariable } from '@/api/variable';
import { Dialog } from '@free-code/ui';

const VALUE_TYPE_OPTIONS: { label: string; value: ModuleVariableType }[] = [
  { label: '字符串 string', value: 'string' },
  { label: '数字 number', value: 'number' },
  { label: '布尔 boolean', value: 'boolean' },
  { label: '对象 object', value: 'object' },
];

/** 按类型把 value 文本转换为对应 JS 值 */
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

/** 编辑时把已有 value 转为文本（boolean → 'true'/'false'，object → 缩进 JSON） */
const initValueText = (v: ModuleVariable): string => {
  const raw = v.value;
  if (raw == null || raw === '') return v.valueType === 'boolean' ? 'false' : v.valueType === 'object' ? '{}' : '';
  if (typeof raw === 'object') return JSON.stringify(raw, null, 2);
  return String(raw);
};

/** 新建/编辑模块变量弹窗（admin 用 ElInput/ElInputNumber/ElSelect/textarea 替代编辑器的 CodeEditor） */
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
    });
    const submitting = ref(false);

    const isEdit = () => !!props.variable;

    // 每次打开按 variable 初始化表单
    watch(
      () => props.modelValue,
      (v) => {
        if (!v) return;
        if (props.variable) {
          const d = props.variable;
          form.code = d.code;
          form.name = d.name;
          form.moduleId = d.moduleId;
          form.valueType = d.valueType || 'string';
          form.valueText = initValueText(d);
          form.description = d.description || '';
          form.status = d.status || 'enabled';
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

    const onTypeChange = (val: any) => {
      form.valueType = val as ModuleVariableType;
      form.valueText = val === 'boolean' ? 'false' : val === 'object' ? '{}' : '';
    };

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
          const res = await updateVariable(props.variable!.id, payload);
          if (res.code !== 0) {
            ElMessage.error(res.message);
            return;
          }
          ElMessage.success('已保存');
        } else {
          const res = await createVariable(payload);
          if (res.code !== 0) {
            ElMessage.error(res.message);
            return;
          }
          ElMessage.success('变量创建成功');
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
        title={isEdit() ? '编辑模块变量' : '新建模块变量'}
        width="520px"
        align-center
        onUpdate:modelValue={(v: boolean) => emit('update:modelValue', v)}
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
        <ElForm label-width="90px">
          <ElFormItem label="变量编码" required>
            <ElInput v-model={form.code} placeholder="唯一编码，如 site_name（即 varKey）" maxlength={50} disabled={isEdit()} />
          </ElFormItem>
          <ElFormItem label="变量名称" required>
            <ElInput v-model={form.name} placeholder="如 站点名称" maxlength={50} />
          </ElFormItem>
          <ElFormItem label="归属模块" required>
            <ElSelect v-model={form.moduleId} style={{ width: '100%' }} filterable placeholder="选择模块">
              {props.modules.map((m) => (
                <ElOption key={m.id} label={`${m.name}（${m.code}）`} value={m.id} />
              ))}
            </ElSelect>
          </ElFormItem>
          <ElFormItem label="值类型">
            <ElSelect v-model={form.valueType} style={{ width: '100%' }} onChange={onTypeChange}>
              {VALUE_TYPE_OPTIONS.map((o) => (
                <ElOption key={o.value} label={o.label} value={o.value} />
              ))}
            </ElSelect>
          </ElFormItem>
          <ElFormItem label="默认值">
            {form.valueType === 'number' ? (
              <ElInputNumber
                modelValue={Number(form.valueText)}
                onUpdate:modelValue={(n: number | undefined) => (form.valueText = String(n ?? ''))}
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
            )}
          </ElFormItem>
          <ElFormItem label="状态">
            <ElSelect v-model={form.status} style={{ width: '100%' }}>
              <ElOption label="启用" value="enabled" />
              <ElOption label="停用" value="disabled" />
            </ElSelect>
          </ElFormItem>
          <ElFormItem label="描述">
            <ElInput v-model={form.description} type="textarea" rows={2} placeholder="用途说明（可选）" maxlength={200} />
          </ElFormItem>
        </ElForm>
      </Dialog>
    );
  },
});
