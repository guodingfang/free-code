import { defineComponent, nextTick, ref, type PropType } from 'vue';
import { ElForm, ElFormItem } from 'element-plus';
import type { FormInstance } from 'element-plus';
import { css } from '@emotion/css';
import { omit } from 'lodash-es';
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

/** 根据配置项生成校验规则（required + 自定义 rules） */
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

/**
 * Schema 驱动的表单容器。
 * - modelValue 为数据对象（直接引用，内部控件直接改其字段，父组件同一对象可见）
 * - schema 为 FormSchemaItem[]，支持分组（isGroup + children）与具名插槽覆盖（slot 名为字段 value）
 */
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
      // 普通表单项
      if (!item.isGroup) {
        return (
          <ElFormItem
            key={item.value}
            label={item.label}
            prop={item.value}
            rules={getRules(item)}
            style={{ width: item.width || props.itemWidth }}
          >
            {slots[item.value] ? (
              slots[item.value]!()
            ) : (
              <FormItem class="form-item" form={props.modelValue} props={{ ...omit(item, ['width']) }} />
            )}
          </ElFormItem>
        );
      }

      // 分组（区间字段，如 起止时间）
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
