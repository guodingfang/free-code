import { computed, defineComponent, reactive, ref, watch } from 'vue';
import type { PropType } from 'vue';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import { Button, Dialog } from '@free-code/ui';
import { FormList } from '@free-code/ui/Form';
import type { FormSchemaItem } from '@free-code/ui/Form';
import { CodeEditor } from '@free-code/ui/src/CodeEditor';
import { usePageStore } from '@free-code/store';
import type { PageVariable } from '@free-code/types';

const VAR_TYPES = [
  { value: 'string', label: '字符串 string' },
  { value: 'number', label: '数字 number' },
  { value: 'boolean', label: '布尔 boolean' },
  { value: 'object', label: '对象 object' },
];

const createEmpty = (): PageVariable => ({ name: '', defaultValue: '', type: 'string', description: '' });

/** 按类型把 defaultValue 文本转换为对应 JS 值 */
const coerceDefault = (raw: string, type: string): any => {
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

/** 编辑时把已有 defaultValue 转为与类型匹配的文本形式（boolean → 'false'，object → 缩进 JSON 字符串） */
const initDefault = (variable: PageVariable): string => {
  const raw = variable.defaultValue;
  if (raw == null || raw === '') return variable.type === 'boolean' ? 'false' : variable.type === 'object' ? '{}' : '';
  if (typeof raw === 'object') return JSON.stringify(raw, null, 2);
  return String(raw);
};

/**
 * 页面变量新增/编辑弹框。
 * - modelValue 控制显隐；data 为 null 时是「新增」，否则是「编辑」
 * - 表单由 FormList（schema 驱动）+ Dialog 封装，name/type 必填校验
 * - 保存逻辑（类型转换 / 重命名 / upsertVariable）内聚在组件内
 */
export default defineComponent({
  name: 'VariableDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    data: { type: Object as PropType<PageVariable | null>, default: null },
    readonly: { type: Boolean, default: false },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const pageStore = usePageStore();
    const formRef = ref<{ validate: () => Promise<any> }>();
    const draft = reactive<PageVariable>(createEmpty());
    const editingName = ref<string | null>(null); // 正在编辑的原变量名（新建为 null）

    // 切换变量类型时重置默认值，保证与控件类型匹配
    const onTypeChange = (value: any) => {
      draft.type = value;
      draft.defaultValue = value === 'boolean' ? 'false' : value === 'object' ? '{}' : '';
    };

    /** 默认值控件随类型切换：string/number 用输入框，boolean 用下拉，object 用 CodeEditor 插槽渲染 */
    const schema = computed<FormSchemaItem[]>(() => {
      let defaultValueItem: FormSchemaItem;
      switch (draft.type) {
        case 'boolean':
          defaultValueItem = {
            value: 'defaultValue',
            label: '默认值',
            type: 'select',
            options: [
              { value: 'true', label: 'true' },
              { value: 'false', label: 'false' },
            ],
          };
          break;
        case 'object':
          // 无 type：FormItem 不渲染，由 defaultValue 具名插槽渲染 CodeEditor
          defaultValueItem = { value: 'defaultValue', label: '默认值', placeholder: '默认值（JSON 对象）' };
          break;
        default:
          defaultValueItem = {
            value: 'defaultValue',
            label: '默认值',
            type: 'input',
            placeholder: draft.type === 'number' ? '默认值（数字）' : '默认值（字符串）',
          };
      }
      return [
        {
          value: 'name',
          label: '变量名',
          type: 'input',
          required: true,
          placeholder: '变量名（如 keyword）',
          props: { disabled: props.readonly },
        },
        {
          value: 'type',
          label: '类型',
          type: 'select',
          required: true,
          options: VAR_TYPES,
          change: onTypeChange,
          props: { disabled: props.readonly },
        },
        { ...defaultValueItem, props: { ...defaultValueItem.props, disabled: props.readonly } },
        {
          value: 'description',
          label: '备注',
          type: 'textarea',
          placeholder: '备注（可选）',
          props: { disabled: props.readonly },
        },
      ];
    });

    const title = computed(() => {
      if (props.readonly) return '查看变量';
      return editingName.value ? '编辑变量' : '新增变量';
    });

    const init = () => {
      if (props.data) {
        Object.assign(draft, {
          name: props.data.name,
          defaultValue: initDefault(props.data),
          type: props.data.type || 'string',
          description: props.data.description || '',
        });
        editingName.value = props.data.name;
      } else {
        Object.assign(draft, createEmpty());
        editingName.value = null;
      }
    };

    // 打开时初始化草稿
    watch(
      () => props.modelValue,
      (visible) => {
        if (visible) init();
      },
    );

    const close = () => emit('update:modelValue', false);

    const save = async () => {
      // 校验不通过时展示错误并停留在弹框
      try {
        await formRef.value?.validate();
      } catch {
        return;
      }
      const variable: PageVariable = {
        name: draft.name.trim(),
        defaultValue: coerceDefault(String(draft.defaultValue ?? ''), draft.type),
        type: draft.type,
        description: draft.description || '',
      };
      // 重命名：先移除旧名，再写入新名
      if (editingName.value && editingName.value !== variable.name) pageStore.removeVariable(editingName.value);
      pageStore.upsertVariable(variable);
      close();
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
        title={title.value}
        width="460px"
        align-center
        v-slots={{
          footer: () =>
            props.readonly ? undefined : (
              <div class={css(cs.flex, cs.jc_fe, cs.gap_x2)}>
                <Button onClick={close}>取消</Button>
                <Button type="primary" onClick={save}>
                  保存
                </Button>
              </div>
            ),
        }}
      >
        <FormList
          ref={formRef}
          modelValue={draft}
          schema={schema.value}
          v-slots={{
            // object 类型时用 CodeEditor 渲染默认值（具名插槽会整体替换 FormItem）
            ...(draft.type === 'object'
              ? {
                  defaultValue: () => (
                    <CodeEditor
                      class={css(cs.wid_100, { height: '120px' })}
                      language="json"
                      v-model={draft.defaultValue}
                    />
                  ),
                }
              : {}),
          }}
        />
      </Dialog>
    );
  },
});
