import { computed } from 'vue';
import type { CSSProperties } from 'vue';
import { ElColorPicker, ElOption, ElSelect } from 'element-plus';

const CUSTOM_VALUE = '__custom__';

/** 选项后的色块：14px 圆角方块，边框走语义 token，底色就是选项本身 */
const swatchClass = 'inline-block shrink-0 w-3.5 h-3.5 rounded-[3px] border border-border-strong';
const swatchEmptyClass = 'border-dashed';
const optionRowClass = 'flex items-center justify-between gap-2 w-full min-w-0';
const optionLabelClass = 'flex-1 min-w-0 truncate';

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
  // 命中某个 CSS 变量选项就显示它，否则显示「自定义颜色」。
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

  /** 色块底色用 `var(--x)` 让浏览器解析，浅深 / 样式集覆盖自动跟随。 */
  const swatchStyle = (value: string): CSSProperties => {
    if (value === CUSTOM_VALUE) return customColor.value ? { background: customColor.value } : {};
    return { background: value };
  };

  return (
    <div class="flex w-full gap-1">
      <ElSelect
        modelValue={selectedOption.value}
        onUpdate:modelValue={handleSelectChange}
        style={{ width: '100%' }}
        v-slots={{
          // 收起态直接看到当前颜色的色块
          prefix: () => (
            <span
              class={[swatchClass, selectedOption.value === CUSTOM_VALUE && !customColor.value ? swatchEmptyClass : '']}
              style={swatchStyle(selectedOption.value)}
            />
          ),
          default: () =>
            options.map((option) => (
              <ElOption key={option.value} label={option.label} value={option.value}>
                <span class={optionRowClass}>
                  <span class={optionLabelClass}>{option.label}</span>
                  <span
                    class={[swatchClass, option.value === CUSTOM_VALUE && !customColor.value ? swatchEmptyClass : '']}
                    style={swatchStyle(option.value)}
                  />
                </span>
              </ElOption>
            )),
        }}
      />
      {isCustom.value && (
        <ElColorPicker class="w-10" modelValue={customColor.value || ''} onUpdate:modelValue={handleColorChange} />
      )}
    </div>
  );
};
