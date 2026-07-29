import { SchemaType } from '@free-code/types';
import { cs } from '@free-code/utils/style';
import { css } from '@emotion/css';
import { ElColorPicker, ElFormItem, ElInput, ElInputNumber, ElOption, ElSelect, ElSwitch } from 'element-plus';
import { Title } from '../common';
import { customRenderers } from '@/components/customRenderers';

const FormItemStyle = css(cs.pl_x4, cs.pr_x4, cs.mb_x2);

export default ({ attrs, formData }: { attrs: SchemaType[]; formData: any }) => {
  if (!attrs) return null;
  if (attrs?.length === 0) return null;
  return (
    <>
      {attrs.map((item: SchemaType, index) => {
        if (!item) return;
        const key = item.key || item.name?.toString() || item.label?.toString() + index.toString();
        let FormControl = <div></div>;
        if (item.type === 'Title') {
          return <Title label={item.label} key={key} />;
        } else if (item.type === 'Input') {
          FormControl = <ElInput v-model={formData[item.name]} {...item.props} />;
        } else if (item.type === 'TextArea') {
          FormControl = <ElInput v-model={formData[item.name]} type="textarea" {...item.props} />;
        } else if (item.type === 'Switch') {
          FormControl = <ElSwitch v-model={formData[item.name]} {...item.props} />;
        } else if (item.type === 'Select') {
          FormControl = (
            <ElSelect v-model={formData[item.name]}>
              {item.props?.options?.map((op: { value: string; label: string; props: any }) => {
                return <ElOption label={op.label} value={op.value} {...op.props} />;
              })}
            </ElSelect>
          );
        } else if (item.type === 'InputNumber') {
          FormControl = <ElInputNumber v-model={formData[item.name]} controls-position="right" {...item.props} />;
        } else if (item.type === 'ColorPicker') {
          FormControl = <ElColorPicker v-model={formData[item.name]} />;
        } else if (item.type === 'function') {
          if (item.render) return item.render(formData);
          if (item.rendererName && customRenderers[item.rendererName]) {
            return customRenderers[item.rendererName](formData);
          }
          return null;
        }
        return (
          <ElFormItem class={FormItemStyle} prop={item.name} key={key} label={item.label}>
            {FormControl}
          </ElFormItem>
        );
      })}
    </>
  );
};
