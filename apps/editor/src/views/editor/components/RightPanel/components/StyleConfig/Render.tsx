import { cs } from '@free-code/utils/style';
import { css } from '@emotion/css';
import { ElFormItem } from 'element-plus';
import { Title } from '../common';
import { CodeEditor } from '@free-code/ui';
import { InputUnit } from '@free-code/ui/Form';
import { CSSProperties } from 'vue';
import BoxContainerInput from './BoxContainerInput';

const FormItemStyle = css(cs.pl_x4, cs.pr_x4, cs.mb_x2);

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
      <Title label="基础" />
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
    </>
  );
};
