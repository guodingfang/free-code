import { cs } from '@free-code/utils/style';
import { css } from '@emotion/css';
import { ElFormItem, ElInput, ElSelect } from 'element-plus';
import { InputUnit } from '@free-code/ui/Form';
import { CSSProperties } from 'vue';
import { DISPLAY_OPTIONS, FLEX_DIRECTION_OPTIONS, FLEX_WRAP_OPTIONS, JUSTIFY_OPTIONS, ALIGN_OPTIONS } from './constants';

const FormItemStyle = css(cs.pl_x4, cs.pr_x4, cs.mb_x2);

export default ({ formData }: { formData: CSSProperties }) => {
  const display = (formData['display'] as string) || '';
  return (
    <>
      <ElFormItem class={FormItemStyle} label={'显示'}>
        <ElSelect
          modelValue={display}
          onUpdate:modelValue={(value: any) => (formData['display'] = value)}
          options={DISPLAY_OPTIONS}
        />
      </ElFormItem>
      {display === 'flex' ? (
        <>
          <ElFormItem class={FormItemStyle} label={'主轴方向'}>
            <ElSelect
              modelValue={(formData['flexDirection'] as string) || 'row'}
              onUpdate:modelValue={(value: any) => (formData['flexDirection'] = value)}
              options={FLEX_DIRECTION_OPTIONS}
            />
          </ElFormItem>
          <ElFormItem class={FormItemStyle} label={'主轴对齐'}>
            <ElSelect
              modelValue={(formData['justifyContent'] as string) || 'flex-start'}
              onUpdate:modelValue={(value: any) => (formData['justifyContent'] = value)}
              options={JUSTIFY_OPTIONS}
            />
          </ElFormItem>
          <ElFormItem class={FormItemStyle} label={'交叉轴对齐'}>
            <ElSelect
              modelValue={(formData['alignItems'] as string) || 'stretch'}
              onUpdate:modelValue={(value: any) => (formData['alignItems'] = value)}
              options={ALIGN_OPTIONS}
            />
          </ElFormItem>
          <ElFormItem class={FormItemStyle} label={'换行'}>
            <ElSelect
              modelValue={(formData['flexWrap'] as string) || 'nowrap'}
              onUpdate:modelValue={(value: any) => (formData['flexWrap'] = value)}
              options={FLEX_WRAP_OPTIONS}
            />
          </ElFormItem>
          <ElFormItem class={FormItemStyle} label={'间距'}>
            <InputUnit v-model={formData['gap']} />
          </ElFormItem>
        </>
      ) : null}
      {display === 'grid' ? (
        <>
          <ElFormItem class={FormItemStyle} label={'列模板'}>
            <ElInput
              modelValue={(formData['gridTemplateColumns'] as string) || ''}
              placeholder="1fr 1fr 1fr"
              onUpdate:modelValue={(value: any) => (formData['gridTemplateColumns'] = value)}
            />
          </ElFormItem>
          <ElFormItem class={FormItemStyle} label={'行模板'}>
            <ElInput
              modelValue={(formData['gridTemplateRows'] as string) || ''}
              placeholder="auto"
              onUpdate:modelValue={(value: any) => (formData['gridTemplateRows'] = value)}
            />
          </ElFormItem>
          <ElFormItem class={FormItemStyle} label={'间距'}>
            <InputUnit v-model={formData['gap']} />
          </ElFormItem>
        </>
      ) : null}
    </>
  );
};
