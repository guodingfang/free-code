import { cs } from '@free-code/utils/style';
import { css } from '@emotion/css';
import { ElFormItem, ElInput, ElInputNumber, ElSelect } from 'element-plus';
import { Title } from '../common';
import { InputUnit } from '@free-code/ui/Form';
import { defineAsyncComponent, CSSProperties } from 'vue';
import { getTokenOptions } from '@free-code/ui';
import BoxContainerInput from './BoxContainerInput';
import DisplayInput from './DisplayInput';
import { POSITION_OPTIONS, OVERFLOW_OPTIONS, BORDER_STYLE_OPTIONS, TEXT_ALIGN_OPTIONS } from './constants';
import ThemeColorInput from './ThemeColorInput';

const CodeEditor = defineAsyncComponent(() =>
  import('@free-code/ui/src/CodeEditor').then((module) => module.CodeEditor),
);

const FormItemStyle = css(cs.pl_x4, cs.pr_x4, cs.mb_x2);

/** 颜色类 Token 选项（排除效果分组：效果 token 只在效果面板消费） */
const COLOR_TOKEN_OPTIONS = [
  ...getTokenOptions({ types: ['color'], excludeGroups: ['effect'] }).map((option) => ({
    label: option.label,
    value: option.value,
  })),
  { label: '自定义颜色', value: '__custom__' },
];

/** 字重 Token 选项 */
const FONT_WEIGHT_OPTIONS = getTokenOptions({ types: ['select'], excludeGroups: ['effect', 'motion'] }).map(
  (option) => ({ label: option.label, value: option.value }),
);

export default ({
  scopeCss,
  onUpdateScopeCss,
  formData,
}: {
  scopeCss: string;
  onUpdateScopeCss: (value: string) => void;
  formData: CSSProperties;
}) => {
  return (
    <div class={css(cs.flex, cs.fd_c, cs.gap_x1, cs.py_x3)}>
      <Title label="自定义样式" />
      <CodeEditor language="css" height="200px" modelValue={scopeCss} onUpdate:modelValue={onUpdateScopeCss} />
      <Title label="布局" />
      <DisplayInput formData={formData} />
      <ElFormItem class={FormItemStyle} label={'宽度'}>
        <InputUnit v-model={formData['width']} />
      </ElFormItem>
      <ElFormItem class={FormItemStyle} label={'高度'}>
        <InputUnit v-model={formData['height']} />
      </ElFormItem>
      <ElFormItem class={FormItemStyle} label={'外边距'}>
        <BoxContainerInput v-model={formData['margin']} type="margin" />
      </ElFormItem>
      <ElFormItem class={FormItemStyle} label={'内边距'}>
        <BoxContainerInput v-model={formData['padding']} type="padding" />
      </ElFormItem>
      <ElFormItem class={FormItemStyle} label={'定位'}>
        <ElSelect
          modelValue={(formData['position'] as string) || 'static'}
          onUpdate:modelValue={(value: any) => (formData['position'] = value)}
          options={POSITION_OPTIONS}
        />
      </ElFormItem>
      <ElFormItem class={FormItemStyle} label={'溢出'}>
        <ElSelect
          modelValue={(formData['overflow'] as string) || 'visible'}
          onUpdate:modelValue={(value: any) => (formData['overflow'] = value)}
          options={OVERFLOW_OPTIONS}
        />
      </ElFormItem>

      <Title label="外观" />
      <ElFormItem class={FormItemStyle} label={'背景色'}>
        <ThemeColorInput
          modelValue={(formData['backgroundColor'] as string) || ''}
          onUpdateModelValue={(value: string) => (formData['backgroundColor'] = value)}
          options={COLOR_TOKEN_OPTIONS}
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
          onUpdate:modelValue={(value: any) => (formData['borderStyle'] = value)}
          options={BORDER_STYLE_OPTIONS}
        />
      </ElFormItem>
      <ElFormItem class={FormItemStyle} label={'边框颜色'}>
        <ThemeColorInput
          modelValue={(formData['borderColor'] as string) || ''}
          onUpdateModelValue={(value: string) => (formData['borderColor'] = value)}
          options={COLOR_TOKEN_OPTIONS}
        />
      </ElFormItem>
      <ElFormItem class={FormItemStyle} label={'阴影'}>
        <ElInput
          modelValue={(formData['boxShadow'] as string) || ''}
          placeholder="2px 2px 4px rgba(0,0,0,.2) 或 var(--shadow-md)"
          onUpdate:modelValue={(value: any) => (formData['boxShadow'] = value)}
        />
      </ElFormItem>
      <ElFormItem class={FormItemStyle} label={'透明度'}>
        <ElInputNumber
          modelValue={formData['opacity'] as number}
          min={0}
          max={1}
          step={0.05}
          controlsPosition="right"
          style={{ width: '100%' }}
          onUpdate:modelValue={(value: number | undefined) => (formData['opacity'] = value)}
        />
      </ElFormItem>

      <Title label="文字" />
      <ElFormItem class={FormItemStyle} label={'文字颜色'}>
        <ThemeColorInput
          modelValue={(formData['color'] as string) || ''}
          onUpdateModelValue={(value: string) => (formData['color'] = value)}
          options={COLOR_TOKEN_OPTIONS}
        />
      </ElFormItem>
      <ElFormItem class={FormItemStyle} label={'字号'}>
        <InputUnit v-model={formData['fontSize']} />
      </ElFormItem>
      <ElFormItem class={FormItemStyle} label={'字重'}>
        <ElSelect
          clearable
          modelValue={(formData['fontWeight'] as string) || undefined}
          onUpdate:modelValue={(value: any) => (formData['fontWeight'] = value)}
          options={FONT_WEIGHT_OPTIONS}
          placeholder="默认"
        />
      </ElFormItem>
      <ElFormItem class={FormItemStyle} label={'行高'}>
        <InputUnit v-model={formData['lineHeight']} />
      </ElFormItem>
      <ElFormItem class={FormItemStyle} label={'字距'}>
        <InputUnit v-model={formData['letterSpacing']} />
      </ElFormItem>
      <ElFormItem class={FormItemStyle} label={'对齐'}>
        <ElSelect
          modelValue={(formData['textAlign'] as string) || ''}
          onUpdate:modelValue={(value: any) => (formData['textAlign'] = value)}
          options={TEXT_ALIGN_OPTIONS}
        />
      </ElFormItem>
    </div>
  );
};
