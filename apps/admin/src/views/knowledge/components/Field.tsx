import { defineComponent } from 'vue';
import FieldLabel from '@/components/FieldLabel';
import { fieldClass, fullRowClass } from '../styles';

/** 知识库表单/详情里的统一字段壳：标签（含帮助图标）+ 控件；`extra` 挂在标签行右侧（如编辑/预览切换）。 */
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
        <div class="flex min-w-0 items-center justify-between gap-2">
          <FieldLabel label={props.label} required={props.required} help={props.hint} />
          {slots.extra?.()}
        </div>
        {slots.default?.()}
      </div>
    );
  },
});
