import { cs } from '@free-code/utils/style';
import { css } from '@emotion/css';
import { ElColorPicker, ElSelect } from 'element-plus';
import { computed } from 'vue';

const CUSTOM_VALUE = '__custom__';

/**
 * 判断值是否为 CSS 变量引用（如 var(--background-color)）
 */
const isVarRef = (value: string): boolean => !!value && value.startsWith('var(');

export default ({
  modelValue,
  onUpdateModelValue,
  options,
}: {
  modelValue: string;
  onUpdateModelValue: (value: string) => void;
  options: { label: string; value: string }[];
}) => {
  // 当前 select 显示的选项值：
  // - 如果 modelValue 匹配某个 CSS 变量选项 → 显示该选项
  // - 否则显示「自定义颜色」
  const selectedOption = computed(() => {
    if (isVarRef(modelValue) && options.some((option) => option.value === modelValue)) {
      return modelValue;
    }
    return CUSTOM_VALUE;
  });

  const customColor = computed(() => {
    return isVarRef(modelValue) ? '' : modelValue;
  });

  const isCustom = computed(() => selectedOption.value === CUSTOM_VALUE);

  const handleSelectChange = (value: string) => {
    if (value === CUSTOM_VALUE) {
      onUpdateModelValue(customColor.value || '');
    } else {
      onUpdateModelValue(value);
    }
  };

  const handleColorChange = (value: string | null) => {
    onUpdateModelValue(value || '');
  };

  return (
    <div class={css(cs.flex, cs.wid_100, cs.gap_x1)}>
      <ElSelect
        modelValue={selectedOption.value}
        onUpdate:modelValue={handleSelectChange}
        options={options}
        style={{ width: '100%' }}
      />
      {isCustom.value && (
        <ElColorPicker
          class={css(cs.w_x10)}
          modelValue={customColor.value || ''}
          onUpdate:modelValue={handleColorChange}
        />
      )}
    </div>
  );
};
