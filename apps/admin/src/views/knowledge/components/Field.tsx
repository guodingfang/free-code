import { defineComponent } from 'vue';
import { fieldClass, fieldHintClass, fieldLabelClass, fullRowClass, requiredMarkClass } from '../styles';

/** 知识库表单/详情里的统一字段壳：标签 + 必填星号 + 下方说明。 */
export default defineComponent({
  name: 'KnowledgeField',
  props: {
    label: { type: String, required: true },
    required: { type: Boolean, default: false },
    full: { type: Boolean, default: false },
    hint: { type: String, default: undefined },
  },
  setup(props, { slots }) {
    return () => (
      <div class={[fieldClass, props.full ? fullRowClass : '']}>
        <span class={fieldLabelClass}>
          {props.label}
          {props.required ? <span class={requiredMarkClass}>*</span> : null}
        </span>
        {slots.default?.()}
        {props.hint ? <span class={fieldHintClass}>{props.hint}</span> : null}
      </div>
    );
  },
});
