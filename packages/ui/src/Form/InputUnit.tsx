import { defineComponent, ref, watch } from 'vue';
import { css } from '@emotion/css';
import { ElInput, ElOption, ElOptionGroup, ElSelect } from 'element-plus';
import type { InputInstance } from 'element-plus';
import { omit } from 'lodash-es';
import { getTokenOptionGroups } from '../Themes/tokenCatalog';

const UNIT_OPTIONS = [
  { label: 'px', value: 'px' },
  { label: '%', value: '%' },
  { label: '原始', value: '__raw__' },
  { label: 'Token', value: '__token__' },
];

const UNIT_TOKEN = '__token__';
const UNIT_RAW = '__raw__';

const LENGTH_PATTERN = /^(-?\d*\.?\d+)([a-z%]*)$/i;

type InputMode = 'unit' | 'raw' | 'token';

interface ParsedValue {
  mode: InputMode;
  value: string;
  unit: string;
}

function parseValue(input: string | number | null | undefined): ParsedValue {
  if (input === null || input === undefined || input === '') {
    return { mode: 'unit', value: '', unit: 'px' };
  }
  if (typeof input === 'number') {
    return { mode: 'unit', value: String(input), unit: 'px' };
  }
  const text = String(input).trim();
  // Token 引用：整体作为值，不再拆单位
  if (text.startsWith('var(')) {
    return { mode: 'token', value: text, unit: '' };
  }
  const match = text.match(LENGTH_PATTERN);
  if (match) {
    return { mode: 'unit', value: match[1], unit: match[2] || 'px' };
  }
  // auto / inherit / calc(...) 等交给用户原样维护
  return { mode: 'raw', value: text, unit: '' };
}

/**
 * 长度输入：支持「数值 + 单位」「原始值」「Token 引用」三种状态。
 * Token 选项来自设计 token 词表（排除效果分组，效果 token 只在效果面板消费）。
 */
export default defineComponent<InputInstance['$props'] & { allowToken?: boolean }>({
  props: {
    modelValue: {
      type: [String, Number],
      default: '',
    },
    /** 是否允许选择 Token；默认允许 */
    allowToken: {
      type: Boolean,
      default: true,
    },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const inputValue = ref('');
    const inputUnit = ref('px');
    const mode = ref<InputMode>('unit');
    const tokenValue = ref('');

    const tokenGroups = getTokenOptionGroups({ types: ['length', 'number'], excludeGroups: ['effect'] });

    watch(
      () => props.modelValue,
      () => {
        const parsed = parseValue(props.modelValue);
        mode.value = parsed.mode;
        inputValue.value = parsed.value;
        inputUnit.value = parsed.unit || 'px';
        tokenValue.value = parsed.mode === 'token' ? parsed.value : '';
      },
      { immediate: true },
    );

    const emitUnitValue = () => {
      emit('update:modelValue', `${inputValue.value}${inputUnit.value}`);
    };

    const emitCurrent = () => {
      if (mode.value === 'token') {
        emit('update:modelValue', tokenValue.value);
        return;
      }
      if (mode.value === 'raw') {
        emit('update:modelValue', inputValue.value);
        return;
      }
      emitUnitValue();
    };

    const handleUnitChange = (value: string) => {
      if (value === UNIT_TOKEN) {
        if (!props.allowToken) return;
        mode.value = 'token';
        tokenValue.value = '';
        emit('update:modelValue', '');
        return;
      }
      if (value === UNIT_RAW) {
        mode.value = 'raw';
        emitCurrent();
        return;
      }
      mode.value = 'unit';
      inputUnit.value = value;
      emitCurrent();
    };

    const unitSelectValue = () => {
      if (mode.value === 'token') return UNIT_TOKEN;
      if (mode.value === 'raw') return UNIT_RAW;
      return inputUnit.value;
    };

    const renderTokenSelect = () => (
      <div class={css({ display: 'flex', width: '100%', gap: '4px' })}>
        <ElSelect
          modelValue={tokenValue.value}
          filterable
          placeholder="选择 Token"
          style={{ flex: 1 }}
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
        <ElSelect
          class={css({ width: '72px', flexShrink: 0 })}
          modelValue={unitSelectValue()}
          options={props.allowToken ? UNIT_OPTIONS : UNIT_OPTIONS.filter((option) => option.value !== UNIT_TOKEN)}
          onUpdate:modelValue={handleUnitChange}
        />
      </div>
    );

    return () =>
      mode.value === 'token' ? (
        renderTokenSelect()
      ) : (
        <ElInput
          {...omit(props, ['modelValue', 'allowToken'])}
          modelValue={inputValue.value}
          onUpdate:modelValue={(value: any) => {
            inputValue.value = value;
            emitCurrent();
          }}
          v-slots={{
            append: () => (
              <ElSelect
                class={css({
                  width: '72px',
                  '.el-select__wrapper': {
                    padding: '4px',
                    fontSize: '14px',
                  },
                  '.el-select__selected-item': {
                    textAlign: 'center',
                  },
                })}
                modelValue={unitSelectValue()}
                onUpdate:modelValue={handleUnitChange}
                placeholder="单位"
                options={props.allowToken ? UNIT_OPTIONS : UNIT_OPTIONS.filter((option) => option.value !== UNIT_TOKEN)}
              />
            ),
          }}
          placeholder="请输入"
        />
      );
  },
});
