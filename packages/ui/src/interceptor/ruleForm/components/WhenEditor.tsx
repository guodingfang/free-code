import { defineComponent, type PropType } from 'vue';
import { ElFormItem, ElInput, ElOption, ElSelect } from 'element-plus';
import { cx } from '@emotion/css';
import { WHEN_CUSTOM, WHEN_PRESETS } from '../constants';
import type { RuleDraftApi } from '../composables/useRuleDraft';
import type { WhenConditionApi } from '../composables/useWhenCondition';
import { errorHintCss, fieldHintCss, formItemCss, inputCss, monoCss, stackCss, whenInputErrorCss } from '../styles';

/** 生效条件：预设下拉 + 自定义表达式输入（解析失败时红框 + 提示） */
export default defineComponent({
  name: 'RuleWhenEditor',
  props: {
    draft: { type: Object as PropType<RuleDraftApi>, required: true },
    when: { type: Object as PropType<WhenConditionApi>, required: true },
    readonly: { type: Boolean, default: false },
  },
  setup(props) {
    return () => {
      const { draft, when, readonly } = props;
      return (
        <ElFormItem label="生效条件" class={formItemCss}>
          <div class={stackCss}>
            <ElSelect
              modelValue={when.whenPreset.value}
              class={inputCss}
              disabled={readonly}
              onChange={(value: string) => (when.whenPreset.value = value)}
            >
              {WHEN_PRESETS.map((preset) => (
                <ElOption key={preset.value || '__always__'} value={preset.value} label={preset.label} />
              ))}
              <ElOption key={WHEN_CUSTOM} value={WHEN_CUSTOM} label="自定义表达式…" />
            </ElSelect>
            {when.showCustomWhen.value && (
              <ElInput
                class={cx(monoCss, when.whenError.value ? whenInputErrorCss : '')}
                modelValue={draft.draft.value.when}
                placeholder="如 {{env === 'dev' && vars.debug}}"
                disabled={readonly}
                onUpdate:modelValue={(value: string) => draft.set('when', value)}
              />
            )}
            {when.whenError.value ? <div class={errorHintCss}>{when.whenError.value}</div> : null}
            <div class={fieldHintCss}>留空恒真；支持 {'{{ }}'} 或裸表达式，运行期按 env / 变量 / 存储判定</div>
          </div>
        </ElFormItem>
      );
    };
  },
});
