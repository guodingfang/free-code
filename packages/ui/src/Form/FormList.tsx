import { defineComponent, nextTick, ref, type PropType } from 'vue';
import { ElForm, ElFormItem, ElTooltip } from 'element-plus';
import type { FormInstance } from 'element-plus';
import { css } from '@emotion/css';
import { omit } from 'lodash-es';
import { CircleHelp } from '@free-code/icons';
import { FormItem } from './FormItem';
import type { FormSchemaItem } from './types';

const formClass = css({
  '.el-form-item__content': {
    width: '100%',
    '.form-item': {
      width: '100%',
    },
  },
});

const groupClass = css({
  display: 'flex',
  gap: '12px',
  alignItems: 'center',
  '.form-group-item': {
    flex: 1,
  },
  '.group-separator': {
    marginBottom: '18px',
  },
});

const hintIconClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  marginLeft: 4,
  color: 'var(--foreground-color-secondary)',
  cursor: 'help',
  '&:hover': { color: 'var(--foreground-color)' },
});

/** 标签 + 问号提示：小字说明收进悬浮层，避免占掉控件宽度、把表单显得很脏 */
const FieldLabel = defineComponent({
  name: 'FormFieldLabel',
  props: {
    label: { type: String, default: '' },
    hint: { type: String, default: '' },
  },
  setup(props) {
    return () => (
      <span class="inline-flex items-center">
        <span>{props.label}</span>
        {props.hint ? (
          <ElTooltip content={props.hint} placement="top" showAfter={150}>
            <span class={hintIconClass} aria-label={props.hint}>
              <CircleHelp size={12} />
            </span>
          </ElTooltip>
        ) : null}
      </span>
    );
  },
});

const labelSlots = (item: FormSchemaItem) =>
  item.hint ? { label: () => <FieldLabel label={item.label || ''} hint={item.hint} /> } : undefined;

const getRules = (item: FormSchemaItem): any[] => {
  let rules: any[] = [];
  if (item.required) {
    rules.push({
      required: true,
      message: `${['input', 'textarea', 'number'].includes(item.type || '') ? '请输入' : '请选择'}${item.label}`,
      trigger: ['input', 'textarea', 'number'].includes(item.type || '') ? 'blur' : 'change',
    });
  }
  if (Array.isArray(item.rules)) {
    rules = [...rules, ...item.rules];
  }
  return rules;
};

// modelValue 由内部控件原地修改（父组件同一对象可见）；支持 isGroup 分组与按字段 value 命名的插槽覆盖。
export const FormList = defineComponent({
  name: 'FormList',
  props: {
    schema: {
      type: Array as PropType<FormSchemaItem[]>,
      default: () => [],
    },
    modelValue: {
      type: Object as PropType<Record<string, any>>,
      default: () => ({}),
    },
    itemWidth: {
      type: String,
      default: '100%',
    },
    labelWidth: {
      type: [String, Number],
      default: 'auto',
    },
    labelPosition: {
      type: String as PropType<'top' | 'left' | 'right'>,
      default: 'right',
    },
  },
  emits: ['update:modelValue'],
  setup(props, { slots, expose }) {
    const formRef = ref<FormInstance>();

    const clearValidate = async (prop?: string | string[]) => {
      await nextTick();
      formRef.value?.clearValidate(prop);
    };

    const resetFields = () => {
      formRef.value?.resetFields();
    };

    const validate = () => {
      return new Promise((resolve, reject) => {
        formRef.value?.validate((valid, fields) => {
          if (valid) {
            resolve(props.modelValue);
          } else {
            reject(fields || props.modelValue);
          }
        });
      });
    };

    expose({ clearValidate, resetFields, validate });

    const renderSchemaItem = (item: FormSchemaItem) => {
      if (!item.isGroup) {
        return (
          <ElFormItem
            key={item.value}
            label={item.label}
            prop={item.value}
            rules={getRules(item)}
            style={{ width: item.width || props.itemWidth }}
            v-slots={labelSlots(item)}
          >
            {slots[item.value] ? (
              slots[item.value]!()
            ) : (
              <FormItem class="form-item" form={props.modelValue} props={{ ...omit(item, ['width']) }} />
            )}
          </ElFormItem>
        );
      }

      const children = item.children;
      if (children?.length) {
        return (
          <div key={item.value} class={groupClass}>
            {children.map((child, index) => [
              <ElFormItem
                key={child.value}
                class="form-group-item"
                label={index === 0 ? item.label : ''}
                prop={child.value}
                rules={getRules(child)}
                v-slots={labelSlots(index === 0 ? { ...child, label: item.label || child.label } : child)}
              >
                <FormItem class="form-item" form={props.modelValue} props={{ ...omit(child, ['width']) }} />
              </ElFormItem>,
              index < children.length - 1 ? (
                <span key={`sep-${child.value}`} class="group-separator">
                  {item.separator || '至'}
                </span>
              ) : null,
            ])}
          </div>
        );
      }

      return null;
    };

    return () => (
      <ElForm
        ref={formRef}
        class={formClass}
        model={props.modelValue}
        label-width={props.labelWidth}
        label-position={props.labelPosition}
      >
        {props.schema.map(renderSchemaItem)}
      </ElForm>
    );
  },
});
