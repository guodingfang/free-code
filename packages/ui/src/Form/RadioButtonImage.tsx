import { ElIcon, ElRadioButton, ElRadioGroup } from 'element-plus';
import { defineComponent, PropType, h } from 'vue';
import type { RadioGroupInstance } from 'element-plus';
import { map, omit } from 'lodash-es';

interface RadioItem {
  type: string | number;
  icon: any;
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
          onUpdate:modelValue={(val) => {
            emit('update:modelValue', val);
          }}
        >
          {map(props.radioList, (item: RadioItem) => (
            <ElRadioButton
              value={item.type}
              v-slots={{
                default: () => <ElIcon size="14">{h(item.icon)}</ElIcon>,
              }}
            ></ElRadioButton>
          ))}
        </ElRadioGroup>
      );
    };
  },
});
