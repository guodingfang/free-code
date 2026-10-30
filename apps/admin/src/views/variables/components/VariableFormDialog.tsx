import { defineComponent, reactive, ref, watch, computed } from 'vue';
import { ElInput, ElInputNumber, ElMessage, ElOption, ElSelect } from 'element-plus';
import type { ModuleItem, ModuleVariable, ModuleVariableType } from '@free-code/types';
import { createVariableApi, updateVariableApi } from '@/api';
import { Button, Dialog, FormList } from '@free-code/ui';
import type { FormSchema } from '@free-code/ui';
import type { ModuleVariableDraft } from '@free-code/ai/drafts';
import {
  VARIABLE_TYPE_OPTIONS,
  coerceVariableValue,
  emptyVariableValueText,
  initVariableValueText,
} from '@free-code/utils';
import type { VariableValueType } from '@free-code/utils';

export default defineComponent({
  name: 'VariableFormDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    variable: { type: Object as () => ModuleVariable | null, default: null },
    modules: { type: Array as () => ModuleItem[], default: () => [] },
    /** AI 生成的草稿：新建时预填编码 / 名称 / 类型 / 默认值 / 描述（保存仍由用户确认） */
    draft: { type: Object as () => ModuleVariableDraft | null, default: null },
  },
  emits: ['update:modelValue', 'saved'],
  setup(props, { emit }) {
    const form = reactive({
      code: '',
      name: '',
      moduleIds: [] as string[],
      valueType: 'string' as ModuleVariableType,
      valueText: '',
      description: '',
      status: 'enabled' as 'enabled' | 'disabled',
      // ⚠️ 不要给这个对象加 `[Symbol.toStringTag]`（历史上为绕类型检查加过）：
      // Vue 的 reactive() 用 Object.prototype.toString 判类型，带上这个 symbol 后
      // 得到 `'[object ]'`，目标类型被判为 INVALID，reactive() 直接原样返回**非响应式**对象。
      // 表现：输入框能敲字（DOM 自己留着），但下拉选中不显示、值类型切换不换控件 ——
      // 因为父组件根本没重渲染。
    });
    const submitting = ref(false);

    const isEdit = () => !!props.variable;

    watch(
      () => props.modelValue,
      (visible) => {
        if (!visible) return;
        // AI 草稿只用于新建；编辑已有变量时以服务端数据为准
        const draft = props.variable ? null : props.draft;
        if (props.variable) {
          const variable = props.variable;
          form.code = variable.code;
          form.name = variable.name;
          form.moduleIds = [...(variable.moduleIds || [])];
          form.valueType = variable.valueType || 'string';
          form.valueText = initVariableValueText(variable.value, variable.valueType);
          form.description = variable.description || '';
          form.status = variable.status || 'enabled';
        } else if (draft) {
          form.code = draft.code;
          form.name = draft.name;
          // 模块 ID 模型不知道，留给用户在表单里选
          form.moduleIds = [];
          form.valueType = draft.valueType;
          form.valueText = initVariableValueText(draft.value, draft.valueType);
          form.description = draft.description || '';
          form.status = 'enabled';
        } else {
          form.code = '';
          form.name = '';
          form.moduleIds = [];
          form.valueType = 'string';
          form.valueText = '';
          form.description = '';
          form.status = 'enabled';
        }
      },
    );

    const onTypeChange = (valueType: any) => {
      form.valueType = valueType as ModuleVariableType;
      form.valueText = emptyVariableValueText(valueType as VariableValueType);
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
        value: 'moduleIds',
        label: '归属模块',
        type: 'select',
        required: true,
        props: { multiple: true, collapseTags: true, filterable: true, placeholder: '选择模块（可多选）' },
        // 与数据源 / 字典弹窗保持一致：模块只显示名称（编码列另有展示，选项里不重复）
        options: props.modules.map((module) => ({ label: module.name, value: module.id })),
      },
      {
        value: 'valueType',
        label: '值类型',
        type: 'select',
        options: VARIABLE_TYPE_OPTIONS,
        change: onTypeChange,
      },
      {
        // 这一项本身不渲染控件：FormList 发现同名插槽（valueText）时会用插槽内容替换，
        // 由下方 valueText 插槽按值类型渲染（文本 / 数字 / 布尔 / JSON）。
        // ⚠️ 曾经漏掉这一项，插槽永远匹配不到字段名，弹窗里根本没有「默认值」控件。
        value: 'valueText',
        label: '默认值',
        type: 'input',
      },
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
      if (!form.moduleIds.length) {
        ElMessage.warning('请选择归属模块');
        return;
      }
      const payload = {
        code: form.code.trim(),
        name: form.name.trim(),
        moduleIds: [...form.moduleIds],
        valueType: form.valueType,
        value: coerceVariableValue(String(form.valueText ?? ''), form.valueType),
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
                      class="font-mono text-[12px]"
                    />
                  ) : (
                    <ElInput v-model={form.valueText} clearable placeholder="默认值（字符串）" />
                  ),
              }}
            </FormList>
          ),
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
