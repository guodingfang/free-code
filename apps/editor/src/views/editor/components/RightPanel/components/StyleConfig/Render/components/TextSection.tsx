import { defineComponent } from 'vue';
import type { CSSProperties, PropType } from 'vue';
import { ElSelect } from 'element-plus';
import { InputUnit } from '@free-code/ui/Form';
import { Field } from '../../../common';
import CollapsibleSection from '../../../common/CollapsibleSection';
import { rowClass } from '../../../common/panelUi';
import ThemeColorInput from '../../ThemeColorInput';
import { COLOR_TOKEN_OPTIONS, FONT_WEIGHT_OPTIONS } from '../constants';
import { TEXT_ALIGN_OPTIONS } from '../../constants';

/** 文字分区：颜色、字号、字重、对齐、行高与字距 */
export default defineComponent({
  name: 'StyleTextSection',
  props: {
    formData: { type: Object as PropType<CSSProperties>, default: () => ({}) },
  },
  setup(props) {
    return () => {
      const formData = props.formData;

      return (
        <CollapsibleSection title="文字" ownerKey="style">
          <div class={rowClass}>
            <Field label="文字颜色" inline>
              <ThemeColorInput
                modelValue={(formData['color'] as string) || ''}
                onUpdateModelValue={(value: string) => (formData['color'] = value)}
                options={COLOR_TOKEN_OPTIONS}
              />
            </Field>
          </div>
          <div class={rowClass}>
            <Field label="字号" inline>
              <InputUnit v-model={formData['fontSize']} />
            </Field>
          </div>
          <div class={rowClass}>
            <Field label="字重" inline>
              <ElSelect
                clearable
                modelValue={(formData['fontWeight'] as string) || undefined}
                onUpdate:modelValue={(value: any) => (formData['fontWeight'] = value)}
                options={FONT_WEIGHT_OPTIONS}
                placeholder="默认"
              />
            </Field>
          </div>
          <div class={rowClass}>
            <Field label="对齐" inline>
              <ElSelect
                modelValue={(formData['textAlign'] as string) || ''}
                onUpdate:modelValue={(value: any) => (formData['textAlign'] = value)}
                options={TEXT_ALIGN_OPTIONS}
              />
            </Field>
          </div>
          <div class={rowClass}>
            <Field label="行高" inline>
              <InputUnit v-model={formData['lineHeight']} />
            </Field>
          </div>
          <div class={rowClass}>
            <Field label="字距" inline>
              <InputUnit v-model={formData['letterSpacing']} />
            </Field>
          </div>
        </CollapsibleSection>
      );
    };
  },
});
