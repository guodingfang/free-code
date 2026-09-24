import { ElRadioButton, ElRadioGroup } from 'element-plus';
import { defineComponent, PropType, Component } from 'vue';
import type { RadioGroupInstance } from 'element-plus';
import { map, omit } from 'lodash-es';
import { RenderIcon } from '@free-code/icons';

interface RadioItem {
  type: string | number;
  icon: string | Component;
}

interface Props extends Partial<RadioGroupInstance['$props']> {
  radioList: RadioItem[];
}

export default defineComponent<Props>({
  props: {
    radioList: {
      type: Array,
      default: () => [] as PropType<RadioItem[]>,
      required: true,
    },
    modelValue: {
      type: [String, Number],
      default: '',
    },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    return () => {
      return (
        <ElRadioGroup
          {...omit(props, ['radioList'])}
          modelValue={props.modelValue}
          onUpdate:modelValue={(value) => {
            emit('update:modelValue', value);
          }}
        >
          {map(props.radioList, (item: RadioItem) => (
            <ElRadioButton
              value={item.type}
              v-slots={{
                default: () => <RenderIcon icon={item.icon} size={14} />,
              }}
            ></ElRadioButton>
          ))}
        </ElRadioGroup>
      );
    };
  },
});
