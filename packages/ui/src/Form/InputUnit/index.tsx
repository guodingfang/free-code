import { defineComponent, ref, watch } from 'vue';
import { ElInput, ElOption, ElOptionGroup, ElSelect } from 'element-plus';
import type { InputInstance } from 'element-plus';
import { omit } from 'lodash-es';
import { getTokenOptionGroups } from '../../Themes/tokenCatalog';
import {
  LENGTH_PATTERN,
  UNIT_OPTIONS,
  UNIT_RAW,
  UNIT_TOKEN,
  isNumberText,
  parseValue,
  sanitizeNumberText,
  type InputMode,
} from './utils';
import { unitInputClass, unitRowClass, unitSelectClass } from './styles';

/** 长度输入：数值+单位 / 原始值 / Token 引用三种状态；Token 选项排除效果分组（只供效果面板消费）。 */
export default defineComponent<InputInstance['$props'] & { allowToken?: boolean }>({
  props: {
    modelValue: {
      type: [String, Number],
      default: '',
    },
    allowToken: {
      type: Boolean,
      default: true,
    },
    /** 数值模式的占位文案；其余透传属性（class / style）落在整行外壳上 */
    placeholder: {
      type: String,
      default: '请输入',
    },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const inputValue = ref('');
    const inputUnit = ref('px');
    const mode = ref<InputMode>('unit');
    const tokenValue = ref('');
    // 父级会把 emit 的值回写成 modelValue，不能再按文本反推模式（否则控件自己弹回去）；
    // 只跳过与刚 emit 完全一致的那次回写，避免漏掉真正的外部变更。
    let lastEmitted: string | null = null;

    const tokenGroups = getTokenOptionGroups({ types: ['length', 'number'], excludeGroups: ['effect'] });

    watch(
      () => props.modelValue,
      (value) => {
        const next = value == null ? '' : String(value);
        if (lastEmitted !== null && next === lastEmitted) {
          lastEmitted = null;
          return;
        }
        lastEmitted = null;
        const parsed = parseValue(value);
        mode.value = parsed.mode;
        inputValue.value = parsed.value;
        inputUnit.value = parsed.unit || 'px';
        tokenValue.value = parsed.mode === 'token' ? parsed.value : '';
      },
      { immediate: true },
    );

    const emitValue = (value: string) => {
      lastEmitted = value;
      emit('update:modelValue', value);
    };

    const emitUnitValue = () => {
      const text = inputValue.value;
      // 清空输入时不要留下一个孤零零的单位（"px"）
      if (text === '') {
        emitValue('');
        return;
      }
      // "-" / "." / "12." 这类半截输入先不写回，否则会拼出 "-px"、"12.px" 这种非法长度
      if (!isNumberText(text)) return;
      emitValue(`${text}${inputUnit.value}`);
    };

    const emitCurrent = () => {
      if (mode.value === 'token') {
        emitValue(tokenValue.value);
        return;
      }
      if (mode.value === 'raw') {
        emitValue(inputValue.value);
        return;
      }
      emitUnitValue();
    };

    /** 单位模式（px / %）单位已固定，输入框只收数字；原始值模式（auto / calc(...)）保持自由输入 */
    const handleInput = (value: any) => {
      const text = value == null ? '' : String(value);
      inputValue.value = mode.value === 'unit' ? sanitizeNumberText(text) : text;
      emitCurrent();
    };

    /** 失焦把 "-" / "12." 这类半截输入收成合法值，面板里不残留非法长度 */
    const handleBlur = () => {
      if (mode.value !== 'unit') return;
      if (inputValue.value === '' || isNumberText(inputValue.value)) return;
      const normalized = sanitizeNumberText(inputValue.value).replace(/\.$/, '');
      inputValue.value = isNumberText(normalized) ? normalized : '';
      emitUnitValue();
    };

    const handleUnitChange = (value: string) => {
      if (value === UNIT_TOKEN) {
        if (!props.allowToken) return;
        // 只切 UI 模式，不写值：用户还没选 Token 时保留原值，取消切换也不丢
        mode.value = 'token';
        tokenValue.value = '';
        return;
      }
      if (value === UNIT_RAW) {
        // 原始值模式沿用当前文本，不 emit（emit 后会被解析回单位模式）
        mode.value = 'raw';
        return;
      }
      mode.value = 'unit';
      inputUnit.value = value;
      // 从 auto / calc(...) 等原始值切回单位时，不拼接成 "autopx"
      const match = inputValue.value.match(LENGTH_PATTERN);
      if (inputValue.value.trim() !== '' && !match) {
        emitValue(inputValue.value);
        return;
      }
      if (match) inputValue.value = match[1];
      emitUnitValue();
    };

    const unitSelectValue = () => {
      if (mode.value === 'token') return UNIT_TOKEN;
      if (mode.value === 'raw') return UNIT_RAW;
      return inputUnit.value;
    };

    const unitOptions = () =>
      props.allowToken ? UNIT_OPTIONS : UNIT_OPTIONS.filter((option) => option.value !== UNIT_TOKEN);

    /** 单位下拉在两种模式下复用同一份外观，切 Token 时单位框不跳位、不变样式 */
    const renderUnitSelect = () => (
      <ElSelect
        class={unitSelectClass}
        modelValue={unitSelectValue()}
        options={unitOptions()}
        onUpdate:modelValue={handleUnitChange}
      />
    );

    const renderTokenSelect = () => (
      <div class={unitRowClass}>
        <ElSelect
          class={unitInputClass}
          modelValue={tokenValue.value}
          filterable
          placeholder="选择 Token"
          onUpdate:modelValue={(value: string) => {
            tokenValue.value = value || '';
            emitCurrent();
          }}
        >
          {tokenGroups.map((group) => (
            <ElOptionGroup key={group.label} label={group.label}>
              {group.options.map((option) => (
                <ElOption key={option.value} label={option.label} value={option.value} />
              ))}
            </ElOptionGroup>
          ))}
        </ElSelect>
        {renderUnitSelect()}
      </div>
    );

    return () =>
      mode.value === 'token' ? (
        renderTokenSelect()
      ) : (
        <div class={unitRowClass}>
          <ElInput
            {...omit(props, ['modelValue', 'allowToken'])}
            class={unitInputClass}
            modelValue={inputValue.value}
            onUpdate:modelValue={handleInput}
            onBlur={handleBlur}
            inputmode={mode.value === 'unit' ? 'decimal' : undefined}
          />
          {renderUnitSelect()}
        </div>
      );
  },
});
