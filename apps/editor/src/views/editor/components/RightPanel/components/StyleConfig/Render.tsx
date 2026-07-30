import { cs } from '@free-code/utils/style';
import { css } from '@emotion/css';
import { ElColorPicker, ElFormItem, ElOption, ElSelect } from 'element-plus';
import { Title } from '../common';
import { CodeEditor } from '@free-code/ui';
import { InputUnit } from '@free-code/ui/Form';
import { CSSProperties } from 'vue';
import BoxContainerInput from './BoxContainerInput';

const FormItemStyle = css(cs.pl_x4, cs.pr_x4, cs.mb_x2);

const POSITION_OPTIONS = [
  { label: '默认', value: 'static' },
  { label: '相对', value: 'relative' },
  { label: '绝对', value: 'absolute' },
  { label: '固定', value: 'fixed' },
  { label: '粘性', value: 'sticky' },
];

const OVERFLOW_OPTIONS = [
  { label: '可见', value: 'visible' },
  { label: '隐藏', value: 'hidden' },
  { label: '滚动', value: 'scroll' },
  { label: '自动', value: 'auto' },
];

const BORDER_STYLE_OPTIONS = [
  { label: '无', value: 'none' },
  { label: '实线', value: 'solid' },
  { label: '虚线', value: 'dashed' },
  { label: '点线', value: 'dotted' },
];

export default ({
  scopeCss,
  onUpdateScopeCss,
  formData,
}: {
  scopeCss: string;
  onUpdateScopeCss: (val: string) => void;
  formData: CSSProperties;
}) => {
  return (
    <>
      <Title label="自定义样式" />
      <CodeEditor language="css" height="200px" modelValue={scopeCss} onUpdate:modelValue={onUpdateScopeCss} />
      <Title label="布局" />
      <ElFormItem class={FormItemStyle} label={'宽度'}>
        <InputUnit v-model={formData['width']} />
      </ElFormItem>
      <ElFormItem class={FormItemStyle} label={'高度'}>
        <InputUnit v-model={formData['height']} />
      </ElFormItem>
      <ElFormItem class={FormItemStyle} label={'外边距'}>
        <BoxContainerInput v-model={formData['margin']} />
      </ElFormItem>
      <ElFormItem class={FormItemStyle} label={'内边距'}>
        <BoxContainerInput v-model={formData['padding']} />
      </ElFormItem>
      <ElFormItem class={FormItemStyle} label={'定位'}>
        <ElSelect
          modelValue={(formData['position'] as string) || 'static'}
          onUpdate:modelValue={(val: any) => (formData['position'] = val)}
          options={POSITION_OPTIONS}
        />
      </ElFormItem>
      <ElFormItem class={FormItemStyle} label={'溢出'}>
        <ElSelect
          modelValue={(formData['overflow'] as string) || 'visible'}
          onUpdate:modelValue={(val: any) => (formData['overflow'] = val)}
          options={OVERFLOW_OPTIONS}
        />
      </ElFormItem>

      <Title label="外观" />
      <ElFormItem class={FormItemStyle} label={'背景色'}>
        <ElColorPicker
          modelValue={(formData['backgroundColor'] as string) || ''}
          onUpdate:modelValue={(val: any) => (formData['backgroundColor'] = val)}
        />
      </ElFormItem>
      <ElFormItem class={FormItemStyle} label={'圆角'}>
        <InputUnit v-model={formData['borderRadius']} />
      </ElFormItem>
      <ElFormItem class={FormItemStyle} label={'边框宽度'}>
        <InputUnit v-model={formData['borderWidth']} />
      </ElFormItem>
      <ElFormItem class={FormItemStyle} label={'边框样式'}>
        <ElSelect
          modelValue={(formData['borderStyle'] as string) || 'none'}
          onUpdate:modelValue={(val: any) => (formData['borderStyle'] = val)}
          options={BORDER_STYLE_OPTIONS}
        />
      </ElFormItem>
      <ElFormItem class={FormItemStyle} label={'边框颜色'}>
        <ElColorPicker
          modelValue={(formData['borderColor'] as string) || ''}
          onUpdate:modelValue={(val: any) => (formData['borderColor'] = val)}
        />
      </ElFormItem>
    </>
  );
};
