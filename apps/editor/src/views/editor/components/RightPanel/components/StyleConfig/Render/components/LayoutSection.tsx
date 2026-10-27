import { defineComponent } from 'vue';
import type { CSSProperties, PropType } from 'vue';
import { ElSelect } from 'element-plus';
import { InputUnit } from '@free-code/ui/Form';
import { Title, Field } from '../../../common';
import { rowClass, pairClass } from '../../../common/panelUi';
import BoxContainerInput from '../../BoxContainerInput';
import DisplayInput from '../../DisplayInput';
import { OVERFLOW_OPTIONS, POSITION_OPTIONS } from '../../constants';

/** 布局分区：显示方式、宽高、内外边距、定位与溢出 */
export default defineComponent({
  name: 'StyleLayoutSection',
  props: {
    formData: { type: Object as PropType<CSSProperties>, default: () => ({}) },
  },
  setup(props) {
    return () => {
      const formData = props.formData;

      return (
        <>
          <Title label="布局" />
          <DisplayInput formData={formData} />
          <div class={rowClass}>
            <Field label="宽度">
              <InputUnit v-model={formData['width']} />
            </Field>
          </div>
          <div class={rowClass}>
            <Field label="高度">
              <InputUnit v-model={formData['height']} />
            </Field>
          </div>
          <div class={rowClass}>
            <Field label="外边距">
              <BoxContainerInput v-model={formData['margin']} type="margin" />
            </Field>
          </div>
          <div class={rowClass}>
            <Field label="内边距">
              <BoxContainerInput v-model={formData['padding']} type="padding" />
            </Field>
          </div>
          <div class={pairClass}>
            <Field label="定位">
              <ElSelect
                modelValue={(formData['position'] as string) || 'static'}
                onUpdate:modelValue={(value: any) => (formData['position'] = value)}
                options={POSITION_OPTIONS}
              />
            </Field>
            <Field label="溢出">
              <ElSelect
                modelValue={(formData['overflow'] as string) || 'visible'}
                onUpdate:modelValue={(value: any) => (formData['overflow'] = value)}
                options={OVERFLOW_OPTIONS}
              />
            </Field>
          </div>
        </>
      );
    };
  },
});
