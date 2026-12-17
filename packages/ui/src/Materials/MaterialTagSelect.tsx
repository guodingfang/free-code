import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElOption, ElSelect } from 'element-plus';
import { normalizeMaterialTags } from '@free-code/utils';

/** 标签多选：已有标签来自 /materials/tags，允许输入新标签；值在入口处做 trim / 去 # / 去重 */
export const MaterialTagSelect = defineComponent({
  name: 'MaterialTagSelect',
  props: {
    modelValue: { type: Array as PropType<string[]>, default: () => [] },
    options: { type: Array as PropType<string[]>, default: () => [] },
    disabled: { type: Boolean, default: false },
    placeholder: { type: String, default: '选择或输入标签' },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    return () => (
      <ElSelect
        modelValue={props.modelValue}
        multiple
        filterable
        allowCreate
        defaultFirstOption
        disabled={props.disabled}
        placeholder={props.placeholder}
        style={{ width: '100%' }}
        onUpdate:modelValue={(value: string[]) => emit('update:modelValue', normalizeMaterialTags(value))}
      >
        {props.options.map((tag) => (
          <ElOption key={tag} label={tag} value={tag} />
        ))}
      </ElSelect>
    );
  },
});
