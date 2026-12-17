import { defineComponent } from 'vue';
import type { CSSProperties, PropType } from 'vue';
import { ElInput, ElInputNumber, ElSelect } from 'element-plus';
import { InputUnit } from '@free-code/ui/Form';
import { Field } from '../../../common';
import CollapsibleSection from '../../../common/CollapsibleSection';
import { rowClass } from '../../../common/panelUi';
import ThemeColorInput from '../../ThemeColorInput';
import { BORDER_STYLE_OPTIONS } from '../../constants';
import { COLOR_TOKEN_OPTIONS } from '../constants';
import { BACKGROUND_FILL_OPTIONS } from '@/utils/backgroundImage';
import BackgroundImageControl from './BackgroundImageControl';

/** 外观分区：背景、圆角、边框、透明度与阴影 */
export default defineComponent({
  name: 'StyleAppearanceSection',
  props: {
    formData: { type: Object as PropType<CSSProperties>, default: () => ({}) },
  },
  setup(props) {
    return () => {
      const formData = props.formData;

      return (
        <CollapsibleSection title="外观" ownerKey="style">
          <div class={rowClass}>
            <Field label="背景色" inline>
              <ThemeColorInput
                modelValue={(formData['backgroundColor'] as string) || ''}
                onUpdateModelValue={(value: string) => (formData['backgroundColor'] = value)}
                options={COLOR_TOKEN_OPTIONS}
              />
            </Field>
          </div>
          <div class={rowClass}>
            <Field label="背景图片" inline>
              <BackgroundImageControl formData={formData} />
            </Field>
          </div>
          {formData['backgroundImage'] ? (
            <div class={rowClass}>
              <Field label="填充方式" inline>
                <ElSelect
                  modelValue={(formData['backgroundSize'] as string) || 'cover'}
                  onUpdate:modelValue={(value: any) => (formData['backgroundSize'] = value)}
                  options={BACKGROUND_FILL_OPTIONS}
                />
              </Field>
            </div>
          ) : null}
          <div class={rowClass}>
            <Field label="圆角" inline>
              <InputUnit v-model={formData['borderRadius']} />
            </Field>
          </div>
          <div class={rowClass}>
            <Field label="边框宽度" inline>
              <InputUnit v-model={formData['borderWidth']} />
            </Field>
          </div>
          <div class={rowClass}>
            <Field label="边框样式" inline>
              <ElSelect
                modelValue={(formData['borderStyle'] as string) || 'none'}
                onUpdate:modelValue={(value: any) => (formData['borderStyle'] = value)}
                options={BORDER_STYLE_OPTIONS}
              />
            </Field>
          </div>
          <div class={rowClass}>
            <Field label="透明度" inline>
              <ElInputNumber
                modelValue={formData['opacity'] as number}
                min={0}
                max={1}
                step={0.05}
                controlsPosition="right"
                style={{ width: '100%' }}
                onUpdate:modelValue={(value: number | undefined) => (formData['opacity'] = value)}
              />
            </Field>
          </div>
          <div class={rowClass}>
            <Field label="边框颜色" inline>
              <ThemeColorInput
                modelValue={(formData['borderColor'] as string) || ''}
                onUpdateModelValue={(value: string) => (formData['borderColor'] = value)}
                options={COLOR_TOKEN_OPTIONS}
              />
            </Field>
          </div>
          <div class={rowClass}>
            <Field label="阴影" inline>
              <ElInput
                modelValue={(formData['boxShadow'] as string) || ''}
                placeholder="2px 2px 4px rgba(0,0,0,.2) 或 var(--shadow-md)"
                onUpdate:modelValue={(value: any) => (formData['boxShadow'] = value)}
              />
            </Field>
          </div>
        </CollapsibleSection>
      );
    };
  },
});
