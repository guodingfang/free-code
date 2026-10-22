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
    /**
     * 自己 emit 出去的值会被父级回写成 modelValue，此时不能再按文本反推模式：
     * 否则切到「原始 / Token」的空值或裸数值会立刻被解析回「单位」模式（控件自己弹回去）。
     * 只跳过「和刚 emit 的完全一致」的那一次回写，避免漏掉真正的外部变更。
     */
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
      // 清空输入时不要留下一个孤零零的单位（"px"）
      emitValue(inputValue.value === '' ? '' : `${inputValue.value}${inputUnit.value}`);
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
