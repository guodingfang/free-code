import { defineComponent } from 'vue';
import FieldLabel from '@/components/FieldLabel';
import { cn } from '@/utils/cn';
import { fieldClass, fullRowClass } from '../styles';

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
        <FieldLabel label={props.label} required={props.required} help={props.title} />
        {slots.default?.()}
      </div>
    );
  },
});
