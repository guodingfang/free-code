import { defineComponent } from 'vue';
import {
  ElCascader,
  ElColorPicker,
  ElDatePicker,
  ElInput,
  ElInputNumber,
  ElOption,
  ElRadio,
  ElRadioButton,
  ElRadioGroup,
  ElSelect,
  ElSwitch,
} from 'element-plus';
import IconPicker from '../IconPicker/IconPicker';
import type { FormSchemaItem } from './types';

type FormModel = Record<string, any>;

const Input = (form: FormModel, props: FormSchemaItem, fullPlaceholder: boolean) => (
  <ElInput
    {...(props.props || {})}
    v-model_trim={form[props.value]}
    placeholder={props.placeholder ?? `请输入${fullPlaceholder ? props.label : ''}`}
    onChange={props.change}
    v-slots={props.unit ? { suffix: () => props.unit } : undefined}
  />
);

const Textarea = (form: FormModel, props: FormSchemaItem, fullPlaceholder: boolean) => (
  <ElInput
    {...(props.props || {})}
    type="textarea"
    v-model={form[props.value]}
    placeholder={props.placeholder ?? `请输入${fullPlaceholder ? props.label : ''}`}
    onChange={props.change}
  />
);

const Select = (form: FormModel, props: FormSchemaItem, fullPlaceholder: boolean) => (
  <ElSelect
    {...(props.props || {})}
    v-model={form[props.value]}
    placeholder={props.placeholder ?? `请选择${fullPlaceholder ? props.label : ''}`}
    onChange={props.change}
  >
    {props.options?.map((item) => (
      <ElOption label={item.label} value={item.value} {...(item.props || {})} />
    ))}
  </ElSelect>
);

const Radio = (form: FormModel, props: FormSchemaItem) => (
  <ElRadioGroup {...(props.props || {})} v-model={form[props.value]} onChange={props.change}>
    {props.options?.map((item) => (
      <ElRadio value={item.value} {...(item.props || {})}>
        {item.label}
      </ElRadio>
    ))}
  </ElRadioGroup>
);

const RadioButton = (form: FormModel, props: FormSchemaItem) => (
  <ElRadioGroup {...(props.props || {})} v-model={form[props.value]} onChange={props.change}>
    {props.options?.map((item) => (
      <ElRadioButton value={item.value} {...(item.props || {})}>
        {item.label}
      </ElRadioButton>
    ))}
  </ElRadioGroup>
);

const Cascader = (form: FormModel, props: FormSchemaItem, fullPlaceholder: boolean) => (
  <ElCascader
    {...(props.props || {})}
    v-model={form[props.value]}
    placeholder={props.placeholder ?? `请选择${fullPlaceholder ? props.label : ''}`}
    options={props.options}
    onChange={props.change}
  />
);

const DatePicker = (form: FormModel, props: FormSchemaItem, fullPlaceholder: boolean) => (
  <ElDatePicker
    // DatePicker 的类型声明未合并 emits，事件监听通过 props 展开注入
    {...{ ...(props.props || {}), onChange: props.change, onCalendarChange: props.calendarChange }}
    v-model={form[props.value]}
    placeholder={props.placeholder ?? `请选择${fullPlaceholder ? props.label : '时间'}`}
    start-placeholder="开始时间"
    end-placeholder="结束时间"
  />
);

const Switch = (form: FormModel, props: FormSchemaItem) => (
  <ElSwitch
    {...(props.props || {})}
    v-model={form[props.value]}
    active-value={props.options?.[0]?.value}
    inactive-value={props.options?.[1]?.value}
    active-text={props.options?.[0]?.label}
    inactive-text={props.options?.[1]?.label}
    onChange={props.change}
  />
);

const Color = (form: FormModel, props: FormSchemaItem) => (
  <ElColorPicker {...(props.props || {})} v-model={form[props.value]} show-alpha />
);

const NumberInput = (form: FormModel, props: FormSchemaItem) => (
  <ElInputNumber {...(props.props || {})} v-model={form[props.value]} controls-position="right" />
);

/** 图标选择器：`props.props` 可透传 prefix / icons / autoFetch / pageSize（见 IconPicker） */
const Icon = (form: FormModel, props: FormSchemaItem) => (
  <IconPicker
    {...(props.props || {})}
    modelValue={form[props.value] || ''}
    onUpdate:modelValue={(value: string) => (form[props.value] = value)}
    onChange={props.change}
  />
);

/** 根据 type 渲染对应的控件 */
export const renderItem = (form: FormModel, props: FormSchemaItem, fullPlaceholder: boolean) => {
  switch (props.type) {
    case 'input':
      return Input(form, props, fullPlaceholder);
    case 'textarea':
      return Textarea(form, props, fullPlaceholder);
    case 'select':
      return Select(form, props, fullPlaceholder);
    case 'radio':
      return Radio(form, props);
    case 'radio-button':
      return RadioButton(form, props);
    case 'cascader':
      return Cascader(form, props, fullPlaceholder);
    case 'datePicker':
      return DatePicker(form, props, fullPlaceholder);
    case 'switch':
      return Switch(form, props);
    case 'color':
      return Color(form, props);
    case 'number':
      return NumberInput(form, props);
    case 'icon':
      return Icon(form, props);
    default:
      return null;
  }
};

/** 单表单项渲染器：form 为数据对象，props 为 FormSchemaItem（含 type 等字段） */
export const FormItem = defineComponent({
  name: 'FormItem',
  props: {
    form: {
      type: Object,
      default: () => ({}),
    },
    props: {
      type: Object,
      default: () => ({}),
    },
    fullPlaceholder: {
      type: Boolean,
      default: true,
    },
  },
  setup(props) {
    return () =>
      props.props.hidden
        ? null
        : renderItem(props.form || {}, props.props as FormSchemaItem, props.props.fullPlaceholder ?? props.fullPlaceholder);
  },
});
