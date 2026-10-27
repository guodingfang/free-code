import { defineComponent, type PropType } from 'vue';
import { ElFormItem, ElRadioButton, ElRadioGroup } from 'element-plus';
import type { ValueSource } from '../../ruleMeta';
import { VALUE_SOURCE_LABEL, VALUE_SOURCE_TIP } from '../constants';
import type { RuleDraftApi } from '../composables/useRuleDraft';
import { formItemCss, sourceTipCss, stackCss } from '../styles';

/** 「值类型」分段按钮 + 类型说明（说明换行放在下方，避免和按钮挤在一行） */
export default defineComponent({
  name: 'RuleValueSourceEditor',
  props: {
    draft: { type: Object as PropType<RuleDraftApi>, required: true },
    readonly: { type: Boolean, default: false },
  },
  setup(props) {
    return () => (
      <ElFormItem label="值类型" class={formItemCss}>
        <div class={stackCss}>
          <ElRadioGroup
            modelValue={props.draft.valueSource.value}
            disabled={props.readonly}
            onUpdate:modelValue={(value: string | number | boolean | undefined) =>
              props.draft.onValueSourceChange(value as ValueSource)
            }
          >
            {props.draft.allowedSources.value.map((source) => (
              <ElRadioButton key={source} value={source}>
                {VALUE_SOURCE_LABEL[source]}
              </ElRadioButton>
            ))}
          </ElRadioGroup>
          <span class={sourceTipCss}>{VALUE_SOURCE_TIP[props.draft.valueSource.value]}</span>
        </div>
      </ElFormItem>
    );
  },
});
