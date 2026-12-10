import { computed, defineAsyncComponent, defineComponent, nextTick, reactive, ref, watch } from 'vue';
import type { PropType } from 'vue';
import { ElInput, ElInputNumber, ElMessage, ElSwitch } from 'element-plus';
import type { InputInstance } from 'element-plus';
import { Button, Dialog } from '@free-code/ui';
import { FormList } from '@free-code/ui/Form';
import type { FormSchemaItem } from '@free-code/ui/Form';
import { usePageStore } from '@free-code/store';
import type { PageVariable } from '@free-code/types';
import { PAGE_VARIABLE_TYPE_OPTIONS } from '@free-code/utils';
import type { VariableValueType } from '@free-code/utils';
import VariableToolbox from './VariableToolbox';
import {
  emptyDraftValue,
  fromDraftValue,
  isJsonValueType,
  toDraftValue,
  validateDraftValue,
  type VariableDraftValue,
} from './variableValue';

/** monaco 静态依赖（dev 下单文件 17MB+）首屏用不到，第一次真正渲染编辑器时才下载 */
const CodeEditor = defineAsyncComponent(() =>
  import('@free-code/ui/src/CodeEditor').then((module) => module.CodeEditor),
);

interface VariableDraft {
  name: string;
  type: VariableValueType;
  defaultValue: VariableDraftValue;
  description: string;
}

const createEmpty = (): VariableDraft => ({
  name: '',
  type: 'string',
  defaultValue: emptyDraftValue('string'),
  description: '',
});

/** 控件说明统一走 label 后的问号提示，控件下方不再放小字：小字会挤掉宽度、把弹框显得脏 */
const VALUE_HINT: Record<VariableValueType, string> = {
  string: '任意文本；空字符串也是一个有效默认值',
  number: '只能输入数字；留空表示不设置默认值',
  boolean: '开关切换 true / false，事件与显隐条件里可直接判断',
  object: 'JSON 对象，如 {"page":1}；保存前会校验格式',
  array: 'JSON 数组，如 ["a","b"]；保存前会校验格式',
};

const jsonEditorWrapClass = 'w-full overflow-hidden rounded-md border border-border-light bg-background';

const switchRowClass = 'flex items-center gap-2 h-8';

const readonlyNoteClass = 'text-[11px] leading-4 text-muted-foreground';

/**
 * 变量新增 / 编辑弹框：类型决定默认值控件（文本 / 数字框 / 开关 / JSON 编辑器），
 * 保存时按类型收敛成真实值。draft 仅新增预填；取消不会写库。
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
    const nameInputRef = ref<InputInstance>();
    const form = reactive<VariableDraft>(createEmpty());
    /** JSON 类默认值的代码编辑器：工具箱靠它把表达式插到光标处 */
    const valueEditorRef = ref<{ insertAtCursor: (text: string) => void }>();
    /** 字符串类型的输入框：没有 Monaco 时退回 selectionStart 插入 */
    const stringInputRef = ref<InputInstance>();
    const editingName = ref<string | null>(null); // 正在编辑的原变量名（新建为 null）
    /**
     * 各类型的默认值草稿：切到别的类型再切回来，要能看到刚才填的内容。
     * 只是表单态，不进页面数据；关闭弹框后丢弃。
     */
    const typeDrafts = ref<Partial<Record<VariableValueType, VariableDraftValue>>>({});

    const typeHint = computed(
      () =>
        PAGE_VARIABLE_TYPE_OPTIONS.find((item: { value: VariableValueType }) => item.value === form.type)?.hint || '',
    );

    /**
     * 切类型：先把当前内容存进该类型的草稿，再恢复目标类型上次的内容；
     * 目标类型没填过才给空值 —— 不再直接清空（对象里写了一大段、切看一眼布尔就全没了）。
     */
    const onTypeChange = (value: VariableValueType) => {
      if (value === form.type) return;
      typeDrafts.value[form.type] = form.defaultValue;
      form.type = value;
      form.defaultValue = Object.prototype.hasOwnProperty.call(typeDrafts.value, value)
        ? (typeDrafts.value[value] as VariableDraftValue)
        : emptyDraftValue(value);
    };

    /** 工具箱只对能承载表达式的类型显示（数字 / 布尔没有意义） */
    const supportsSnippet = computed(() => form.type === 'string' || isJsonValueType(form.type));

    /** 编辑器工具条 / 输入框后缀里的图标按钮 */
    const iconToolbox = () =>
      supportsSnippet.value ? (
        <VariableToolbox variant="icon" disabled={props.readonly} onInsert={insertSnippet} />
      ) : null;

    /** 把片段插到光标处；取不到光标就追加到末尾，不打断已写的内容 */
    const insertSnippet = (text: string) => {
      if (props.readonly) return;
      if (isJsonValueType(form.type) && valueEditorRef.value) {
        valueEditorRef.value.insertAtCursor(text);
      } else {
        const current = typeof form.defaultValue === 'string' ? form.defaultValue : '';
        const input = stringInputRef.value?.input as HTMLInputElement | undefined;
        const start = input?.selectionStart ?? current.length;
        const end = input?.selectionEnd ?? current.length;
        form.defaultValue = `${current.slice(0, start)}${text}${current.slice(end)}`;
      }
      // 插完立刻校验一次，别让人等到保存才知道格式不对；不阻止继续编辑
      const error = validateDraftValue(form.defaultValue, form.type);
      if (error) ElMessage.warning(error);
    };

    /** 默认值一栏的校验：JSON 形态、数字合法性都在这里拦，避免存进一个坏值 */
    const valueRules = computed(() => [
      {
        trigger: ['blur', 'change'],
        validator: (_rule: unknown, _value: unknown, callback: (error?: Error) => void) => {
          const error = validateDraftValue(form.defaultValue, form.type);
          callback(error ? new Error(error) : undefined);
        },
      },
    ]);

    const schema = computed<FormSchemaItem[]>(() => [
      {
        value: 'name',
        label: '变量名',
        type: 'input',
        required: true,
        hint: '字母 / 数字 / 下划线，不以数字开头。事件与表达式里用 {{ variables.名称 }} 引用，改名不会自动更新已有引用',
      },
      {
        value: 'type',
        label: '类型',
        type: 'radio-button',
        required: true,
        hint: typeHint.value,
        options: PAGE_VARIABLE_TYPE_OPTIONS,
        change: onTypeChange,
        props: { disabled: props.readonly },
      },
      {
        // 控件由 defaultValue 插槽提供；这里只保留 label / 提示 / 校验规则
        value: 'defaultValue',
        label: '默认值',
        hint: VALUE_HINT[form.type],
        rules: valueRules.value,
      },
      {
        value: 'description',
        label: '备注',
        type: 'textarea',
        hint: '可选，显示在变量列表与事件参数的说明里',
        props: { rows: 2, maxlength: 200, disabled: props.readonly },
      },
    ]);

    const title = computed(() => {
      if (props.readonly) return '查看变量';
      return editingName.value ? '编辑变量' : '新增变量';
    });

    const init = () => {
      // 草稿只在新增时预填：editingName 留空，保存走 upsert 而不是「改名」
      const source = props.data || props.draft;
      if (source) {
        const type = (source.type || 'string') as VariableValueType;
        Object.assign(form, {
          name: source.name,
          type,
          defaultValue: toDraftValue(source.defaultValue, type),
          description: source.description || '',
        });
        editingName.value = props.data ? props.data.name : null;
      } else {
        Object.assign(form, createEmpty());
        editingName.value = null;
      }
      // 每次打开都重新攒草稿：草稿只服务本次编辑
      typeDrafts.value = {};
      if (source) typeDrafts.value[form.type] = form.defaultValue;
    };

    watch(
      () => props.modelValue,
      (visible) => {
        if (!visible) return;
        init();
        void nextTick(() => {
          if (!props.readonly) nameInputRef.value?.focus();
        });
      },
    );

    const close = () => emit('update:modelValue', false);

    const save = async () => {
      try {
        await formRef.value?.validate();
      } catch {
        return;
      }
      // 校验通过后再收敛：JSON 类此时一定可解析
      const variable: PageVariable = {
        name: form.name.trim(),
        defaultValue: fromDraftValue(form.defaultValue, form.type),
        type: form.type,
        description: form.description || '',
      };
      if (editingName.value && editingName.value !== variable.name) pageStore.removeVariable(editingName.value);
      pageStore.upsertVariable(variable);
      // saved 先于关闭：调用方据此推进队列里的下一条草稿（取消不会触发）
      emit('saved');
      close();
    };

    const renderName = () => (
      <ElInput
        ref={nameInputRef}
        class="font-mono"
        modelValue={form.name}
        onUpdate:modelValue={(value: string) => (form.name = value)}
        placeholder="如 keyword、searchParams"
        maxlength={40}
        disabled={props.readonly}
        clearable
        onKeydown={(event: Event | KeyboardEvent) => {
          const keyboardEvent = event as KeyboardEvent;
          if (keyboardEvent.key !== 'Enter' || keyboardEvent.isComposing) return;
          event.preventDefault();
          if (!props.readonly) void save();
        }}
      />
    );

    const renderValueEditor = () => {
      const disabled = props.readonly;

      if (form.type === 'number') {
        return (
          <ElInputNumber
            modelValue={typeof form.defaultValue === 'number' ? form.defaultValue : undefined}
            onUpdate:modelValue={(value: number | undefined) => (form.defaultValue = value)}
            controlsPosition="right"
            disabled={disabled}
            placeholder="留空表示不设默认值"
            style={{ width: '100%' }}
          />
        );
      }

      if (form.type === 'boolean') {
        return (
          <div class={switchRowClass}>
            <ElSwitch
              modelValue={form.defaultValue === true}
              onUpdate:modelValue={(value: boolean | string | number) => (form.defaultValue = value === true)}
              disabled={disabled}
              activeText="true"
              inactiveText="false"
            />
          </div>
        );
      }

      if (isJsonValueType(form.type)) {
        return (
          <div class={jsonEditorWrapClass}>
            <CodeEditor
              ref={valueEditorRef}
              class="w-full"
              height="min(320px, 45vh)"
              language="json"
              modelValue={typeof form.defaultValue === 'string' ? form.defaultValue : ''}
              readOnly={disabled}
              showFormat
              onUpdate:modelValue={(value: string) => (form.defaultValue = value)}
              v-slots={{ toolbar: () => (props.readonly ? null : iconToolbox()) }}
            />
          </div>
        );
      }

      return (
        <ElInput
          ref={stringInputRef}
          modelValue={typeof form.defaultValue === 'string' ? form.defaultValue : ''}
          onUpdate:modelValue={(value: string) => (form.defaultValue = value)}
          disabled={disabled}
          clearable
          placeholder="默认值（字符串，支持 {{ }} 表达式）"
          v-slots={{ suffix: () => (props.readonly ? null : iconToolbox()) }}
        />
      );
    };

    /** 默认值一栏就是控件本身：工具箱以图标形式嵌在编辑器工具条 / 输入框后缀里，不再单独占一行 */
    const renderDefaultValueCell = () => renderValueEditor();

    return () => (
      <Dialog
        modelValue={props.modelValue}
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
        title={title.value}
        width="min(760px, 94vw)"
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
        <div class="flex flex-col gap-2">
          <FormList
            ref={formRef}
            modelValue={form}
            schema={schema.value}
            labelPosition="top"
            labelWidth="auto"
            v-slots={{ name: renderName, defaultValue: renderDefaultValueCell }}
          />
          {props.readonly ? (
            <p class={readonlyNoteClass}>该变量引用自模块，需到模块资产里修改，页面侧只能查看。</p>
          ) : null}
        </div>
      </Dialog>
    );
  },
});
