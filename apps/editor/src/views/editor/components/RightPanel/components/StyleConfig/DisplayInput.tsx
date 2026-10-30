import { ElInput, ElSelect } from 'element-plus';
import { InputUnit } from '@free-code/ui/Form';
import { CSSProperties } from 'vue';
import { Field, rowClass } from '../common';
import {
  DISPLAY_OPTIONS,
  FLEX_DIRECTION_OPTIONS,
  FLEX_WRAP_OPTIONS,
  JUSTIFY_OPTIONS,
  ALIGN_OPTIONS,
} from './constants';

export default ({ formData }: { formData: CSSProperties }) => {
  const display = (formData['display'] as string) || '';
  return (
    <>
      <div class={rowClass}>
        <Field inline label="显示">
          <ElSelect
            modelValue={display}
            onUpdate:modelValue={(value: any) => (formData['display'] = value)}
            options={DISPLAY_OPTIONS}
          />
        </Field>
      </div>
      {display === 'flex' ? (
        <>
          <div class={rowClass}>
            <Field inline label="主轴方向">
              <ElSelect
                modelValue={(formData['flexDirection'] as string) || 'row'}
                onUpdate:modelValue={(value: any) => (formData['flexDirection'] = value)}
                options={FLEX_DIRECTION_OPTIONS}
              />
            </Field>
          </div>
          <div class={rowClass}>
            <Field inline label="换行">
              <ElSelect
                modelValue={(formData['flexWrap'] as string) || 'nowrap'}
                onUpdate:modelValue={(value: any) => (formData['flexWrap'] = value)}
                options={FLEX_WRAP_OPTIONS}
              />
            </Field>
          </div>
          <div class={rowClass}>
            <Field inline label="主轴对齐">
              <ElSelect
                modelValue={(formData['justifyContent'] as string) || 'flex-start'}
                onUpdate:modelValue={(value: any) => (formData['justifyContent'] = value)}
                options={JUSTIFY_OPTIONS}
              />
            </Field>
          </div>
          <div class={rowClass}>
            <Field inline label="交叉轴对齐">
              <ElSelect
                modelValue={(formData['alignItems'] as string) || 'stretch'}
                onUpdate:modelValue={(value: any) => (formData['alignItems'] = value)}
                options={ALIGN_OPTIONS}
              />
            </Field>
          </div>
          <div class={rowClass}>
            <Field inline label="间距">
              <InputUnit v-model={formData['gap']} />
            </Field>
          </div>
        </>
      ) : null}
      {display === 'grid' ? (
        <>
          <div class={rowClass}>
            <Field inline label="列模板" hint="如 1fr 1fr 1fr">
              <ElInput
                modelValue={(formData['gridTemplateColumns'] as string) || ''}
                placeholder="1fr 1fr 1fr"
                onUpdate:modelValue={(value: any) => (formData['gridTemplateColumns'] = value)}
              />
            </Field>
          </div>
          <div class={rowClass}>
            <Field inline label="行模板">
              <ElInput
                modelValue={(formData['gridTemplateRows'] as string) || ''}
                placeholder="auto"
                onUpdate:modelValue={(value: any) => (formData['gridTemplateRows'] = value)}
              />
            </Field>
          </div>
          <div class={rowClass}>
            <Field inline label="间距">
              <InputUnit v-model={formData['gap']} />
            </Field>
          </div>
        </>
      ) : null}
    </>
  );
};
