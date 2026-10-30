import { computed, defineAsyncComponent, defineComponent, reactive, ref, watch } from 'vue';
import type { PropType } from 'vue';
import { Button, Dialog } from '@free-code/ui';
import { FormList } from '@free-code/ui/Form';
import type { FormSchemaItem } from '@free-code/ui/Form';
import { usePageStore } from '@free-code/store';
import type { PageVariable } from '@free-code/types';
import {
  VARIABLE_TYPE_OPTIONS,
  coerceVariableValue,
  emptyVariableValueText,
  initVariableValueText,
} from '@free-code/utils';
import type { VariableValueType } from '@free-code/utils';

/** monaco 静态依赖（dev 下单文件 17MB+）首屏用不到，第一次真正渲染编辑器时才下载 */
const CodeEditor = defineAsyncComponent(() =>
  import('@free-code/ui/src/CodeEditor').then((module) => module.CodeEditor),
);

const createEmpty = (): PageVariable => ({ name: '', defaultValue: '', type: 'string', description: '' });

/**
 * 页面变量新增/编辑弹框。
 * - modelValue 控制显隐；data 为 null 时是「新增」，否则是「编辑」
 * - draft：AI 草稿，新增模式下预填表单但仍是「新增」（不会误删同名已有变量）
 * - 表单由 FormList（schema 驱动）+ Dialog 封装，name/type 必填校验
 * - 保存逻辑（类型转换 / 重命名 / upsertVariable）内聚在组件内
 */
export default defineComponent({
  name: 'VariableDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    data: { type: Object as PropType<PageVariable | null>, default: null },
    readonly: { type: Boolean, default: false },
    /** AI 草稿：仅 data 为 null（新增）时生效 */
    draft: { type: Object as PropType<PageVariable | null>, default: null },
  },
  emits: ['update:modelValue', 'saved'],
  setup(props, { emit }) {
    const pageStore = usePageStore();
    const formRef = ref<{ validate: () => Promise<any> }>();
    const draft = reactive<PageVariable>(createEmpty());
    const editingName = ref<string | null>(null); // 正在编辑的原变量名（新建为 null）

    // 切换变量类型时重置默认值，保证与控件类型匹配
    const onTypeChange = (value: any) => {
      draft.type = value;
      draft.defaultValue = emptyVariableValueText(value as VariableValueType);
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
          options: VARIABLE_TYPE_OPTIONS,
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
      // 草稿只在新增时预填：editingName 留空，保存走 upsert 而不是「改名」
      const source = props.data || props.draft;
      if (source) {
        Object.assign(draft, {
          name: source.name,
          defaultValue: initVariableValueText(source.defaultValue, source.type || 'string'),
          type: source.type || 'string',
          description: source.description || '',
        });
        editingName.value = props.data ? props.data.name : null;
      } else {
        Object.assign(draft, createEmpty());
        editingName.value = null;
      }
    };

    watch(
      () => props.modelValue,
      (visible) => {
        if (visible) init();
      },
    );

    const close = () => emit('update:modelValue', false);

    const save = async () => {
      try {
        await formRef.value?.validate();
      } catch {
        return;
      }
      const variable: PageVariable = {
        name: draft.name.trim(),
        defaultValue: coerceVariableValue(String(draft.defaultValue ?? ''), draft.type),
        type: draft.type,
        description: draft.description || '',
      };
      if (editingName.value && editingName.value !== variable.name) pageStore.removeVariable(editingName.value);
      pageStore.upsertVariable(variable);
      // saved 先于关闭：调用方据此推进队列里的下一条草稿（取消不会触发）
      emit('saved');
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
              <div class="flex justify-end gap-2">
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
                    <CodeEditor class="w-full" height="120px" language="json" v-model={draft.defaultValue} />
                  ),
                }
              : {}),
          }}
        />
      </Dialog>
    );
  },
});
