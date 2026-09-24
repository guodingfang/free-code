import { defineComponent, reactive, ref, watch, computed } from 'vue';
import { ElButton, ElMessage } from 'element-plus';
import { css } from '@emotion/css';
import type { StyleSet, StyleSetStatus } from '@free-code/types';
import { lightTokens } from '@free-code/ui';
import type { CoreTokens } from '@free-code/ui';
import { createStyleSet, updateStyleSet } from '@/api/styleSet';
import { Dialog, FormList } from '@free-code/ui';
import type { FormSchema } from '@free-code/ui';

interface StyleSetForm {
  code: string;
  name: string;
  status: StyleSetStatus;
  description: string;
  // 主题色字段
  '--primary-color': string;
  '--primary-color-foreground': string;
  '--foreground-color': string;
  '--foreground-color-secondary': string;
  '--foreground-color-emphasis': string;
  '--foreground-color-active': string;
  '--background-color': string;
  '--background-color-subtle': string;
  '--background-color-emphasis': string;
  '--background-color-glass': string;
  '--background-color-white': string;
  '--overlay-color': string;
  '--border-color': string;
  '--border-radius': string;
  [key: string]: any;
}

const tokenFields: Array<{ key: string; label: string; type: 'color' | 'input' }> = [
  { key: '--primary-color', label: '主题色', type: 'color' },
  { key: '--primary-color-foreground', label: '主题色文字', type: 'color' },
  { key: '--foreground-color', label: '默认文本', type: 'color' },
  { key: '--foreground-color-secondary', label: '次要文本', type: 'color' },
  { key: '--foreground-color-emphasis', label: '强调/标题', type: 'color' },
  { key: '--foreground-color-active', label: '激活/高亮', type: 'color' },
  { key: '--background-color', label: '主背景', type: 'color' },
  { key: '--background-color-subtle', label: '浅背景', type: 'color' },
  { key: '--background-color-emphasis', label: '深背景', type: 'color' },
  { key: '--background-color-glass', label: '毛玻璃', type: 'color' },
  { key: '--background-color-white', label: '卡片白底', type: 'color' },
  { key: '--overlay-color', label: '弹层遮罩', type: 'color' },
  { key: '--border-color', label: '边框色', type: 'color' },
  { key: '--border-radius', label: '圆角', type: 'input' },
];

const createEmptyForm = (): StyleSetForm => ({
  code: '',
  name: '',
  status: 'enabled',
  description: '',
  '--primary-color': '',
  '--primary-color-foreground': '',
  '--foreground-color': '',
  '--foreground-color-secondary': '',
  '--foreground-color-emphasis': '',
  '--foreground-color-active': '',
  '--background-color': '',
  '--background-color-subtle': '',
  '--background-color-emphasis': '',
  '--background-color-glass': '',
  '--background-color-white': '',
  '--overlay-color': '',
  '--border-color': '',
  '--border-radius': '',
});

export default defineComponent({
  name: 'StyleSetFormDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    styleSet: { type: Object as () => StyleSet | null, default: null },
  },
  emits: ['update:modelValue', 'saved'],
  setup(props, { emit }) {
    const form = reactive<StyleSetForm>(createEmptyForm());
    const submitting = ref(false);

    watch(
      () => props.modelValue,
      (visible) => {
        if (!visible) return;
        const styleSet = props.styleSet;
        form.code = styleSet?.code || '';
        form.name = styleSet?.name || '';
        form.status = styleSet?.status || 'enabled';
        form.description = styleSet?.description || '';
        // 初始化 token 字段
        tokenFields.forEach((tokenField) => {
          form[tokenField.key] = styleSet?.tokens?.[tokenField.key as keyof CoreTokens] || '';
        });
      },
    );

    const isEdit = () => !!props.styleSet;

    const basicSchema = computed<FormSchema>(() => [
      {
        value: 'code',
        label: '样式集编码',
        type: 'input',
        required: true,
        props: { placeholder: '唯一编码，如 shanxi_green', maxlength: 50, disabled: isEdit() },
      },
      {
        value: 'name',
        label: '样式集名称',
        type: 'input',
        required: true,
        props: { placeholder: '如 山西绿主题', maxlength: 50 },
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
        props: { rows: 2, placeholder: '样式集说明', maxlength: 200 },
      },
    ]);

    const tokenSchema = computed<FormSchema>(() =>
      tokenFields.map((tokenField) => ({
        value: tokenField.key,
        label: tokenField.label,
        type: tokenField.type,
        props: tokenField.type === 'color' ? { 'show-alpha': true, 'color-format': 'rgb' } : { placeholder: '如 8px' },
      })),
    );

    const restoreDefault = () => {
      tokenFields.forEach((tokenField) => {
        const key = tokenField.key as keyof CoreTokens;
        form[tokenField.key] = lightTokens[key] || '';
      });
    };

    const handleClose = () => emit('update:modelValue', false);

    const handleSubmit = async () => {
      if (!form.code.trim() || !form.name.trim()) {
        ElMessage.warning('请填写样式集编码和名称');
        return;
      }
      // 收集 token
      const tokens: Record<string, string> = {};
      tokenFields.forEach((tokenField) => {
        if (form[tokenField.key]) tokens[tokenField.key] = form[tokenField.key];
      });
      const payload = {
        code: form.code.trim(),
        name: form.name.trim(),
        status: form.status,
        description: form.description.trim(),
        tokens,
      };
      submitting.value = true;
      try {
        if (isEdit()) {
          const response = await updateStyleSet(props.styleSet!.id, payload);
          if (response.code !== 0) {
            ElMessage.error(response.message);
            return;
          }
          ElMessage.success('已保存');
        } else {
          const response = await createStyleSet(payload);
          if (response.code !== 0) {
            ElMessage.error(response.message);
            return;
          }
          ElMessage.success('样式集创建成功');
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
        title={isEdit() ? '编辑样式集' : '新建样式集'}
        width="640px"
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
      >
        {{
          default: () => (
            <div class={css({ maxHeight: '60vh', overflow: 'auto', paddingRight: '8px' })}>
              <FormList schema={basicSchema.value} modelValue={form} labelWidth="120px" />
              <div
                class={css({
                  marginTop: '16px',
                  borderTop: '1px solid var(--el-border-color-lighter)',
                  paddingTop: '16px',
                })}
              >
                <div
                  class={css({
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '12px',
                  })}
                >
                  <div class={css({ fontSize: '14px', fontWeight: 500 })}>主题色配置</div>
                  <ElButton size="small" onClick={restoreDefault}>
                    恢复默认
                  </ElButton>
                </div>
                <FormList schema={tokenSchema.value} modelValue={form} labelWidth="120px" />
              </div>
            </div>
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
