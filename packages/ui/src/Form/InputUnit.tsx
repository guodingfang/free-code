import { defineComponent, ref, watch } from 'vue';
import { css } from '@emotion/css';
import { ElInput, ElSelect, ElOption } from 'element-plus';
import type { InputInstance } from 'element-plus';
import { omit } from 'lodash-es';

const unitOptions = [
  {
    label: 'px',
    value: 'px',
  },
  {
    label: '%',
    value: '%',
  },
  // {
  //   label: '数字',
  //   value: 'number',
  // },
];

function getValue<T>(value: T) {
  const inputValue: {
    value: string | number;
    unit: string;
  } = {
    value: '',
    unit: '',
  };
  if (typeof value === 'string') {
    if (value.includes('px')) {
      inputValue.unit = 'px';
      inputValue.value = value.split('px').join('');
    } else if (value.includes('%')) {
      inputValue.unit = '%';
      inputValue.value = value.split('%').join('');
    }
  } else {
    inputValue.unit = 'px';
    inputValue.value = +value;
  }
  // else if (typeof value === 'number') {
  //   inputValue.unit = 'number';
  //   inputValue.value = value;
  // }

  return inputValue;
}

export default defineComponent<InputInstance['$props']>({
  props: {
    modelValue: {
      type: [String, Number],
      default: '',
    },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const inputValue = ref();
    const inputUnit = ref('');

    watch(
      () => props.modelValue,
      () => {
        const { value, unit } = getValue(props.modelValue);
        inputValue.value = value;
        inputUnit.value = unit || 'px';
      },
      {
        immediate: true,
      },
    );

    const handleInputChange = () => {
      console.log('inputUnit.value=>', inputUnit.value);
      emit('update:modelValue', `${inputValue.value}${inputUnit.value}`);
    };

    return () => (
      <ElInput
        {...omit(props, ['modelValue'])}
        modelValue={inputValue.value}
        onUpdate:modelValue={(value: any) => {
          inputValue.value = value;
          handleInputChange();
        }}
        v-slots={{
          append: () => (
            <ElSelect
              class={css({
                width: '56px',
                '.el-select__wrapper': {
                  padding: '4px',
                  fontSize: '14px',
                },
                '.el-select__selected-item': {
                  textAlign: 'center',
                },
              })}
              modelValue={inputUnit.value}
              onUpdate:modelValue={(value) => {
                inputUnit.value = value;
                handleInputChange();
              }}
              placeholder={`选择`}
              options={unitOptions}
            />
          ),
        }}
        placeholder={`请输入`}
      />
    );
  },
});
