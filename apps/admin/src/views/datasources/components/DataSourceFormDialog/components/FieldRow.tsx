import { defineComponent } from 'vue';
import { cn } from '@/utils/cn';
import { fieldClass, fieldLabelClass, fullRowClass, requiredClass } from '../styles';

/** 表单字段壳：标签在上、控件在下；full 为跨整行 */
export default defineComponent({
  name: 'DataSourceFieldRow',
  props: {
    label: { type: String, required: true },
    required: { type: Boolean, default: false },
    full: { type: Boolean, default: false },
    title: { type: String, default: undefined },
  },
  setup(props, { slots }) {
    return () => (
      <div class={cn(fieldClass, props.full && fullRowClass)}>
        <span class={fieldLabelClass} title={props.title}>
          {props.label}
          {props.required ? <span class={requiredClass}>*</span> : null}
        </span>
        {slots.default?.()}
      </div>
    );
  },
});
